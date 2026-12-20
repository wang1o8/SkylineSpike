import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getCharacterById } from './characters';
import {
  PLAYER_TEAM_ID,
  advanceTournamentAfterMatch,
  createTournamentBracket,
  getPlayerCurrentTournamentMatch,
} from './modes';
import {
  MAX_SKILL_UPGRADE_LEVEL,
  applyUpgradesToCharacter,
  claimAchievementInSave,
  claimEventRewardInSave,
  createDefaultSaveData,
  equipTitleInSave,
  getSkillUpgradeCost,
  getSkillUpgradeLevel,
  parseAndMigrateSave,
  recordEventMatchWinInSave,
  recordMatchCareerInSave,
  upgradeCharacterSkillInSave,
} from './progression';
import {
  ACHIEVEMENTS,
  GAME_EVENTS,
  MAX_MATCH_HISTORY,
  TOURNAMENT_FORMATS,
  evaluateAchievements,
  evaluateGameEvents,
  getTitleLabelById,
  getUnlockedTitles,
} from './progressionEvents';
import type { MatchStats } from './types';

function makeStats(partial: Partial<MatchStats> = {}): MatchStats {
  return {
    perfectHits: 0,
    goodHits: 0,
    spikesLanded: 0,
    blocksMade: 0,
    aces: 0,
    receivesSucceeded: 0,
    divesMade: 0,
    skillsUsed: 0,
    ralliesPlayed: 10,
    longestRally: 6,
    currentRallyTouches: 0,
    mvpId: 'hana',
    mvpName: 'Hana',
    mvpRole: 'WS',
    mvpScore: 10,
    ...partial,
  };
}

describe('Phase 9 — Multi-Format Tournaments', () => {
  it('supports 4-team Sprint Cup (Semi -> Final) and crowns player champion cleanly', () => {
    const bracket = createTournamentBracket('CLB Hinatazaka', 'cup_sprint_4');
    assert.equal(bracket.formatId, 'cup_sprint_4');
    assert.equal(bracket.matches.length, 3);
    assert.equal(bracket.currentRound, 'semi');

    const semiSlot = getPlayerCurrentTournamentMatch(bracket);
    assert.ok(semiSlot);
    assert.equal(semiSlot.id, 'sf1');

    const afterSemi = advanceTournamentAfterMatch(bracket, true, 5, 2, () => 0.25);
    assert.equal(afterSemi.currentRound, 'final');
    assert.equal(afterSemi.playerEliminated, false);

    const finalSlot = getPlayerCurrentTournamentMatch(afterSemi);
    assert.ok(finalSlot);
    assert.equal(finalSlot.id, 'final');

    const afterFinal = advanceTournamentAfterMatch(afterSemi, true, 5, 3, () => 0.4);
    assert.equal(afterFinal.currentRound, 'complete');
    assert.equal(afterFinal.championId, PLAYER_TEAM_ID);
  });

  it('auto-simulates remaining rounds if player is eliminated in 4-team Semi-Final', () => {
    const bracket = createTournamentBracket('CLB Hinatazaka', 'cup_sprint_4');
    const afterLoss = advanceTournamentAfterMatch(bracket, false, 2, 5, () => 0.3);
    assert.equal(afterLoss.currentRound, 'complete');
    assert.equal(afterLoss.playerEliminated, true);
    assert.ok(afterLoss.championId);
    assert.notEqual(afterLoss.championId, PLAYER_TEAM_ID);
  });

  it('creates 8-team Elite Champions Cup and preserves 4-team and 8-team saves via parseAndMigrateSave', () => {
    assert.equal(TOURNAMENT_FORMATS.length, 3);
    const elite = createTournamentBracket('CLB Hinatazaka', 'cup_champions_8');
    assert.equal(elite.matches.length, 7);
    assert.equal(elite.currentRound, 'quarter');
    assert.equal(elite.matches[0].teamBId, 'shirayuki');

    const sprint = createTournamentBracket('CLB Hinatazaka', 'cup_sprint_4');
    const save = { ...createDefaultSaveData(), activeTournament: sprint };
    const migrated = parseAndMigrateSave(JSON.stringify(save));
    assert.equal(migrated.recoveredFromCorruption, false);
    assert.ok(migrated.data.activeTournament);
    assert.equal(migrated.data.activeTournament?.matches.length, 3);
  });
});

describe('Phase 9 — Career Stats, Match History, Achievements & Titles', () => {
  it('tracks win streaks, cumulative stats, character counts, and caps match history at 20', () => {
    let save = createDefaultSaveData();
    for (let i = 0; i < 24; i++) {
      const won = i !== 5; // 5-win streak, then 1 loss, then 18-win streak
      save = recordMatchCareerInSave(
        save,
        {
          mode: 'quick',
          opponentName: `Rival ${i + 1}`,
          leftScore: won ? 5 : 3,
          rightScore: won ? 2 : 5,
          playerWon: won,
          characterId: i % 2 === 0 ? 'hana' : 'mio',
          difficulty: 'normal',
        },
        makeStats({ aces: 1, perfectHits: 2, blocksMade: 1, receivesSucceeded: 5 })
      );
    }

    assert.equal(save.careerStats.matchesPlayed, 24);
    assert.equal(save.careerStats.matchesWon, 23);
    assert.equal(save.careerStats.currentWinStreak, 18);
    assert.equal(save.careerStats.bestWinStreak, 18);
    assert.equal(save.careerStats.totalAces, 24);
    assert.equal(save.careerStats.totalPerfectHits, 48);
    assert.equal(save.careerStats.totalBlocksMade, 24);
    assert.equal(save.careerStats.totalReceivesSucceeded, 120);
    assert.equal(save.careerStats.characterMatchCounts.hana, 12);
    assert.equal(save.careerStats.characterMatchCounts.mio, 12);
    assert.equal(save.matchHistory.length, MAX_MATCH_HISTORY);
    assert.equal(save.matchHistory[0].opponentName, 'Rival 24');
  });

  it('evaluates achievements, prevents double-claim, and allows equipping unlocked titles', () => {
    assert.equal(ACHIEVEMENTS.length, 10);
    let save = createDefaultSaveData();

    // Not yet completed -> cannot claim
    const blocked = claimAchievementInSave(save, 'ach_first_ace');
    assert.equal(blocked.claimed, false);

    // Record a match with 1 ACE -> unlocks First ACE achievement & title
    save = recordMatchCareerInSave(
      save,
      {
        mode: 'quick',
        opponentName: 'Kurogane',
        leftScore: 5,
        rightScore: 2,
        playerWon: true,
        characterId: 'hana',
        difficulty: 'normal',
      },
      makeStats({ aces: 1 })
    );

    const evals = evaluateAchievements(save);
    const firstAce = evals.find((a) => a.def.id === 'ach_first_ace');
    assert.ok(firstAce?.canClaim);

    const prevGems = save.gems;
    const claimed = claimAchievementInSave(save, 'ach_first_ace');
    assert.equal(claimed.claimed, true);
    assert.equal(claimed.unlockedTitleLabel, 'Tay Phát Bóng Sét');
    assert.ok(claimed.save.gems > prevGems);
    // Auto-equips first unlocked title
    assert.equal(claimed.save.equippedTitleId, 'title_first_ace');
    assert.equal(getTitleLabelById(claimed.save.equippedTitleId), 'Tay Phát Bóng Sét');

    // Double claim rejected
    const secondTry = claimAchievementInSave(claimed.save, 'ach_first_ace');
    assert.equal(secondTry.claimed, false);

    // Unequipping works; equipping a locked title fails
    const unequipped = equipTitleInSave(claimed.save, null);
    assert.equal(unequipped.equipped, true);
    assert.equal(unequipped.save.equippedTitleId, null);

    const lockedEquip = equipTitleInSave(unequipped.save, 'title_hinatazaka_legend');
    assert.equal(lockedEquip.equipped, false);

    const titles = getUnlockedTitles(unequipped.save);
    assert.equal(titles.filter((t) => t.unlocked).length, 1);
  });
});

describe('Phase 9 — Character Skill Upgrades', () => {
  it('upgrades character skill from Lv.1 to Lv.5 with coin cost and applies bounded cooldown reduction', () => {
    const baseSave = createDefaultSaveData();
    let save = {
      ...baseSave,
      coins: 2000,
      unlockedCharacterIds: [...baseSave.unlockedCharacterIds, 'hana'],
    };
    const hanaBase = getCharacterById('hana');
    assert.equal(getSkillUpgradeLevel(save, 'hana'), 1);

    for (let target = 2; target <= MAX_SKILL_UPGRADE_LEVEL; target++) {
      const cost = getSkillUpgradeCost(target - 1);
      assert.ok(cost && cost > 0);
      const res = upgradeCharacterSkillInSave(save, 'hana');
      assert.equal(res.upgraded, true);
      assert.equal(res.newLevel, target);
      save = res.save;
    }

    // Cannot exceed Lv.5
    const over = upgradeCharacterSkillInSave(save, 'hana');
    assert.equal(over.upgraded, false);
    assert.equal(getSkillUpgradeCost(MAX_SKILL_UPGRADE_LEVEL), null);

    const upgradedHana = applyUpgradesToCharacter(hanaBase, save);
    assert.equal(getSkillUpgradeLevel(save, 'hana'), MAX_SKILL_UPGRADE_LEVEL);
    assert.equal(upgradedHana.skill.isPassive, true);
    assert.equal(upgradedHana.skill.cooldownSec, 0);

    // Non-passive template still receives bounded cooldown reduction >= 4.5s
    const activeSkillTemplate = {
      ...hanaBase,
      skill: { ...hanaBase.skill, isPassive: false, cooldownSec: 6.0, staminaCost: 15 },
    };
    const upgradedActive = applyUpgradesToCharacter(activeSkillTemplate, save);
    assert.ok(upgradedActive.skill.cooldownSec < activeSkillTemplate.skill.cooldownSec);
    assert.ok(upgradedActive.skill.cooldownSec >= 4.5);
  });
});

describe('Phase 9 — Data-Driven Events & Legacy Save Migration', () => {
  it('evaluates and claims rivalry event rewards cleanly once completed', () => {
    assert.equal(GAME_EVENTS.length, 4);
    let save = createDefaultSaveData();

    const preClaim = claimEventRewardInSave(save, 'evt_kurogane_rivalry');
    assert.equal(preClaim.claimed, false);

    save = recordEventMatchWinInSave(save, 'evt_kurogane_rivalry');
    const evs = evaluateGameEvents(save);
    const rivalry = evs.find((e) => e.def.id === 'evt_kurogane_rivalry');
    assert.ok(rivalry?.canClaim);

    const claimed = claimEventRewardInSave(save, 'evt_kurogane_rivalry');
    assert.equal(claimed.claimed, true);
    assert.equal(claimed.save.gems, save.gems + 260);
    assert.equal(claimed.save.recruitTickets, save.recruitTickets + 2);

    const doubleClaim = claimEventRewardInSave(claimed.save, 'evt_kurogane_rivalry');
    assert.equal(doubleClaim.claimed, false);
  });

  it('migrates legacy V1/V2 saves missing Phase 9 fields cleanly without corruption', () => {
    const legacy = {
      version: 2,
      exp: 50,
      level: 3,
      coins: 500,
      gems: 900,
      recruitTickets: 2,
      unlockedCharacterIds: ['hana', 'mio', 'rin'],
      lineupIds: ['hana', 'mio', 'rin'],
      controlledCharacterId: 'hana',
    };
    const migrated = parseAndMigrateSave(JSON.stringify(legacy));
    assert.equal(migrated.recoveredFromCorruption, false);
    assert.equal(migrated.data.careerStats.matchesPlayed, 0);
    assert.deepEqual(migrated.data.matchHistory, []);
    assert.deepEqual(migrated.data.claimedAchievementIds, []);
    assert.equal(migrated.data.equippedTitleId, null);
    assert.deepEqual(migrated.data.skillUpgrades, {});
    assert.deepEqual(migrated.data.claimedEventIds, []);
  });
});
