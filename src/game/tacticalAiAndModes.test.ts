import assert from 'node:assert/strict';
import test from 'node:test';
import { TeamAICoordinator } from './ai';
import { ALL_PLAYABLE_CHARACTERS, CHARACTERS } from './characters';
import { computeMaxStamina, getCharacterGameplayModifiers, validateCharacterBalance } from './characterSystem';
import { CONFIG } from './config';
import {
  computeAttackLaunch,
  computeReceiveLaunch,
  computeServeLaunch,
  computeSetLaunch,
  resolveBlockContact,
} from './mechanics';
import {
  PLAYER_TEAM_ID,
  RIVAL_CLUBS,
  STORY_CHAPTERS,
  TRAINING_DRILLS,
  advanceTournamentAfterMatch,
  createTournamentBracket,
  getPlayerCurrentTournamentMatch,
} from './modes';
import { createBallEntity, predictBallTrajectory, stepBallPhysics } from './physics';
import {
  MAX_UPGRADE_PER_STAT,
  SAVE_VERSION,
  applyUpgradesToCharacter,
  calculateMatchRewards,
  createDefaultSaveData,
  grantExpAndCoins,
  parseAndMigrateSave,
  unlockCharacterInSave,
  upgradeCharacterStatInSave,
} from './progression';
import { createInitialRig } from './rig';
import { createInitialRulesState, registerBallTouch, resetRallyTouches, resolveFloorLanding } from './rules';
import type { CharacterData, Difficulty, PlayerEntity } from './types';

function makeSimPlayers(roster: CharacterData[]): PlayerEntity[] {
  return roster.map((raw, idx) => {
    const data: CharacterData = { ...raw, isHuman: false };
    const homeX = CONFIG.formation[data.team][data.role];
    const maxStamina = computeMaxStamina(data);
    return {
      data,
      x: homeX,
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
      stamina: maxStamina,
      maxStamina,
      skillCooldown: 0,
      skillActiveTimer: 0,
      skillArmed: false,
      teamTempoBuffTimer: 0,
      aiState: 'Idle',
      aiTargetX: homeX,
      aiReactionTimer: 0,
      aiShouldJump: false,
      aiJumpDelay: 0,
      aiAssigned: false,
      aiPlannedAttack: 'open',
      aiPlannedSet: 'open',
      netFaultCooldown: 0,
      walkCycle: idx,
      rig: createInitialRig(idx * 0.5),
    };
  });
}

function runHeadlessConsecutiveRallies(difficulty: Difficulty, rallyCount: number) {
  const ai = new TeamAICoordinator();
  const players = makeSimPlayers([...CHARACTERS]);
  let rules = createInitialRulesState('left');
  const dt = CONFIG.canvas.fixedDt;

  let completedRallies = 0;
  let totalContacts = 0;
  let spikesExecuted = 0;
  let setsExecuted = 0;
  let receivesOrDives = 0;
  let blocksAttempted = 0;
  let maxStepDeltaX = 0;

  for (let r = 0; r < rallyCount; r++) {
    ai.reset();
    rules = resetRallyTouches(rules);
    const serverSide = r % 2 === 0 ? 'left' : 'right';
    const teamPlayers = players.filter((p) => p.data.team === serverSide);
    const server = teamPlayers[r % teamPlayers.length];

    for (const p of players) {
      p.x = CONFIG.formation[p.data.team][p.data.role];
      p.y = CONFIG.court.floorY;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.actionCooldown = 0;
      p.blockingActiveTimer = 0;
      p.aiReactionTimer = 0;
    }

    server.x = serverSide === 'left' ? CONFIG.court.serveLeftX : CONFIG.court.serveRightX;
    const ball = createBallEntity(server.x + server.facing * 26, CONFIG.court.floorY - 96);
    const serveType = ai.chooseAIServeType(server, difficulty, Math.random, rules);
    const serveLaunch = computeServeLaunch(server, ball, serveType, 'GOOD', 0, 0);
    ball.vx = serveLaunch.vx;
    ball.vy = serveLaunch.vy;
    ball.spin = serveLaunch.spin;
    ball.isFloatServe = serveLaunch.isFloatServe;
    ball.isServeBall = true;
    ball.active = true;
    ball.inPlay = true;
    ball.lastTouchTeam = serverSide;
    ball.lastTouchPlayerId = server.data.id;

    let rallyEnded = false;
    for (let step = 0; step < 60 * 14 && !rallyEnded; step++) {
      const pred = predictBallTrajectory(ball);
      ai.assignTeamResponders(players, ball, pred, rules, difficulty);

      // Verify strictly <= 1 assigned receiver per team
      const leftRecv = ai.getReceiverId('left');
      const rightRecv = ai.getReceiverId('right');
      assert.ok(leftRecv === null || players.some((p) => p.data.id === leftRecv && p.data.team === 'left'));
      assert.ok(rightRecv === null || players.some((p) => p.data.id === rightRecv && p.data.team === 'right'));

      for (const p of players) {
        if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
        if (p.blockingActiveTimer > 0) p.blockingActiveTimer = Math.max(0, p.blockingActiveTimer - dt);

        const prevX = p.x;
        const dec = ai.updatePlayerAI(p, players, ball, pred, rules, difficulty, dt);
        const prof = ai.getDifficultyProfile(p, difficulty);
        const mods = getCharacterGameplayModifiers(p);
        const maxSpeed = CONFIG.physics.playerBaseSpeed * mods.speedMult * prof.speedMultiplier;

        if (dec.moveDir !== 0) {
          p.vx += dec.moveDir * CONFIG.physics.playerAccelGround * mods.speedMult * dt;
          if (Math.abs(p.vx) > maxSpeed) p.vx = Math.sign(p.vx) * maxSpeed;
        } else {
          p.vx *= 0.8;
        }
        p.x += p.vx * dt;
        const minX =
          p.data.team === 'left'
            ? Math.min(prevX, CONFIG.court.leftBoundX - 20)
            : CONFIG.court.netX + CONFIG.court.playerNetBuffer;
        const maxX =
          p.data.team === 'left'
            ? CONFIG.court.netX - CONFIG.court.playerNetBuffer
            : Math.max(prevX, CONFIG.court.rightBoundX + 20);
        p.x = Math.max(minX, Math.min(maxX, p.x));

        const dx = Math.abs(p.x - prevX);
        if (dx > maxStepDeltaX) maxStepDeltaX = dx;

        if (dec.wantsJump && p.grounded) {
          p.vy = -CONFIG.physics.playerBaseJumpVel * mods.jumpMult;
          p.grounded = false;
        }
        if (!p.grounded) {
          p.vy += CONFIG.physics.playerGravity * dt;
          p.y += p.vy * dt;
          if (p.y >= CONFIG.court.floorY) {
            p.y = CONFIG.court.floorY;
            p.vy = 0;
            p.grounded = true;
            p.blockingActiveTimer = 0;
          }
        }

        if (dec.actionType && p.actionCooldown <= 0) {
          if (dec.actionType === 'BLOCK') {
            p.blockingActiveTimer = CONFIG.block.activeDuration;
            p.actionCooldown = CONFIG.actions.cooldown;
            blocksAttempted++;
          } else {
            const touchRes = registerBallTouch(rules, p.data.team, false);
            rules = touchRes.state;
            totalContacts++;
            if (touchRes.fault) {
              rallyEnded = true;
              break;
            }
            if (dec.actionType === 'RECEIVE' || dec.actionType === 'DIVE') {
              receivesOrDives++;
              if (dec.actionType === 'DIVE') {
                p.vx = (ball.x >= p.x ? 1 : -1) * CONFIG.actions.diveLungeSpeed;
              }
              const setter = players.find((m) => m.data.team === p.data.team && m.data.role === 'S');
              const launch = computeReceiveLaunch(p, ball, setter ? setter.x : p.x, dec.grade, dec.aimXBias);
              ball.vx = launch.vx;
              ball.vy = launch.vy;
              ball.spin = launch.spin;
              ball.isServeBall = false;
              ball.isFloatServe = false;
              ball.lastTouchTeam = p.data.team;
              ball.lastTouchPlayerId = p.data.id;
              p.actionCooldown = CONFIG.actions.cooldown;
            } else if (dec.actionType === 'SET') {
              setsExecuted++;
              const launch = computeSetLaunch(p, ball, dec.setStyle, rules.touchCount >= 3, null, dec.aimXBias, dec.aimYBias);
              ball.vx = launch.vx;
              ball.vy = launch.vy;
              ball.spin = launch.spin;
              ball.lastTouchTeam = p.data.team;
              ball.lastTouchPlayerId = p.data.id;
              ball.lastSetStyle = launch.setStyle;
              p.actionCooldown = CONFIG.actions.cooldown;
            } else if (dec.actionType === 'SPIKE') {
              spikesExecuted++;
              const launch = computeAttackLaunch(p, ball, dec.attackType, dec.grade, dec.aimXBias, dec.aimYBias, prof.spikePowerFactor);
              ball.vx = launch.vx;
              ball.vy = launch.vy;
              ball.spin = launch.spin;
              ball.lastTouchTeam = p.data.team;
              ball.lastTouchPlayerId = p.data.id;
              ball.lastAttackType = dec.attackType;
              ball.lastActionWasSpike = dec.attackType !== 'tip';
              p.actionCooldown = CONFIG.actions.cooldown;
            }
          }
        }
      }

      if (rallyEnded) break;
      const bStep = stepBallPhysics(ball, dt, players);
      assert.ok(Number.isFinite(ball.x) && Number.isFinite(ball.y), 'Ball position must remain finite');

      if (bStep.blockedByPlayer) {
        const blk = resolveBlockContact(bStep.blockedByPlayer, ball);
        ball.vx = blk.vx;
        ball.vy = blk.vy;
        ball.lastTouchTeam = bStep.blockedByPlayer.data.team;
        ball.lastTouchPlayerId = bStep.blockedByPlayer.data.id;
        bStep.blockedByPlayer.blockingActiveTimer = 0;
      }

      if (bStep.hitFloor) {
        const outcome = resolveFloorLanding(rules, ball.x, ball.lastTouchTeam);
        rules = outcome.state;
        rallyEnded = true;
      }
    }

    completedRallies++;
    if (rules.winner !== null) {
      rules = createInitialRulesState(r % 2 === 0 ? 'right' : 'left');
    }
  }

  return {
    completedRallies,
    totalContacts,
    spikesExecuted,
    setsExecuted,
    receivesOrDives,
    blocksAttempted,
    maxStepDeltaX,
  };
}

// === TACTICAL AI: 10+ CONSECUTIVE RALLIES PER DIFFICULTY ===

test('Volleyball Tactical AI completes 12 consecutive rallies on EASY without NaN or teleport', () => {
  const res = runHeadlessConsecutiveRallies('easy', 12);
  assert.equal(res.completedRallies, 12);
  assert.ok(res.totalContacts >= 12, `Expected real rallies/contacts, got ${res.totalContacts}`);
  assert.ok(res.maxStepDeltaX <= 12, `AI must obey physical speed caps (no teleport), got dx=${res.maxStepDeltaX}`);
});

test('Volleyball Tactical AI completes 12 consecutive rallies on NORMAL with team coordination', () => {
  const res = runHeadlessConsecutiveRallies('normal', 12);
  assert.equal(res.completedRallies, 12);
  assert.ok(res.receivesOrDives >= 8, `Expected coordinated receives/dives, got ${res.receivesOrDives}`);
  assert.ok(res.setsExecuted >= 4, `Expected setter plays, got ${res.setsExecuted}`);
  assert.ok(res.maxStepDeltaX <= 12, `AI must obey physical speed caps, got dx=${res.maxStepDeltaX}`);
});

test('Volleyball Tactical AI completes 12 consecutive rallies on HARD with full tactical offense & defense', () => {
  const res = runHeadlessConsecutiveRallies('hard', 12);
  assert.equal(res.completedRallies, 12);
  assert.ok(res.receivesOrDives >= 10, `Expected sharp defensive plays, got ${res.receivesOrDives}`);
  assert.ok(res.spikesExecuted >= 4, `Expected offensive attacks, got ${res.spikesExecuted}`);
  assert.ok(res.maxStepDeltaX <= 12, `AI must obey physical speed caps, got dx=${res.maxStepDeltaX}`);
});

test('Difficulty fairness & progression: Easy < Normal < Hard and speedMultiplier <= 1.0', () => {
  const { easy, normal, hard } = CONFIG.ai.difficulties;
  assert.ok(easy.reactionDelay > normal.reactionDelay && normal.reactionDelay > hard.reactionDelay);
  assert.ok(easy.predictionErrorPx > normal.predictionErrorPx && normal.predictionErrorPx > hard.predictionErrorPx);
  assert.ok(easy.mistakeRate > normal.mistakeRate && normal.mistakeRate > hard.mistakeRate);
  assert.ok(easy.gapExploitSkill < normal.gapExploitSkill && normal.gapExploitSkill < hard.gapExploitSkill);
  assert.ok(easy.speedMultiplier <= 1.0 && normal.speedMultiplier <= 1.0 && hard.speedMultiplier <= 1.0);
});

test('Offensive AI gap analysis identifies open front/mid/deep court zones accurately', () => {
  const ai = new TeamAICoordinator();
  const players = makeSimPlayers([...CHARACTERS]);
  // Push all right defenders deep to the back line -> front zone must be widest gap!
  for (const p of players) {
    if (p.data.team === 'right') p.x = CONFIG.court.rightBoundX - 30;
  }
  const gaps = ai.analyzeOpponentGaps('left', players);
  assert.equal(gaps.bestZone, 'front');
});

// === CHARACTER BALANCE, STORY, TOURNAMENT, TRAINING & PROGRESSION ===

test('All 6 playable characters and all 21 rival characters satisfy fair stat balance caps', () => {
  for (const ch of ALL_PLAYABLE_CHARACTERS) {
    const check = validateCharacterBalance(ch);
    assert.equal(check.valid, true, `${ch.name} failed balance check: ${check.errors.join(', ')}`);
  }
  for (const club of RIVAL_CLUBS) {
    assert.equal(club.roster.length, 3);
    for (const ch of club.roster) {
      const check = validateCharacterBalance(ch);
      assert.equal(check.valid, true, `${club.name} ${ch.name} failed balance check: ${check.errors.join(', ')}`);
    }
  }
});

test('Story Mode has 7 chapters, 82 distinct matches, and complete pre/post dialogues', () => {
  assert.equal(STORY_CHAPTERS.length, 7);
  const matchIds = new Set<string>();
  for (const ch of STORY_CHAPTERS) {
    assert.ok(ch.matches.length >= 10);
    for (const m of ch.matches) {
      matchIds.add(m.id);
      assert.ok(m.preDialogue.length >= 2);
      assert.ok(m.postWinDialogue.length >= 1);
      assert.ok(m.postLoseDialogue.length >= 1);
    }
  }
  assert.equal(matchIds.size, 82);
  assert.equal(TRAINING_DRILLS.length, 23);
});

test('8-team Tournament advances cleanly through Quarter-Final, Semi-Final, and Final to Champion', () => {
  let tour = createTournamentBracket('CLB Hinatazaka');
  assert.equal(tour.matches.length, 7);
  assert.equal(tour.currentRound, 'quarter');
  assert.equal(getPlayerCurrentTournamentMatch(tour)?.id, 'qf1');

  // Win QF -> advance to SF
  tour = advanceTournamentAfterMatch(tour, true, 5, 2, () => 0.4);
  assert.equal(tour.currentRound, 'semi');
  assert.equal(getPlayerCurrentTournamentMatch(tour)?.id, 'sf1');

  // Win SF -> advance to Final
  tour = advanceTournamentAfterMatch(tour, true, 5, 3, () => 0.4);
  assert.equal(tour.currentRound, 'final');
  assert.equal(getPlayerCurrentTournamentMatch(tour)?.id, 'final');

  // Win Final -> crowned Champion!
  tour = advanceTournamentAfterMatch(tour, true, 5, 4, () => 0.4);
  assert.equal(tour.currentRound, 'complete');
  assert.equal(tour.championId, PLAYER_TEAM_ID);

  // Elimination path also crowns a real AI champion cleanly
  let elim = createTournamentBracket('CLB Hinatazaka');
  elim = advanceTournamentAfterMatch(elim, false, 2, 5, () => 0.5);
  assert.equal(elim.currentRound, 'complete');
  assert.equal(elim.playerEliminated, true);
  assert.ok(elim.championId !== null && elim.championId !== PLAYER_TEAM_ID);
});

test('Progression save system handles unlock, capped upgrades, EXP leveling, and corrupted JSON recovery', () => {
  // Corrupted JSON & bad schema version recover safely without throwing
  const corrupt1 = parseAndMigrateSave('{broken json');
  assert.equal(corrupt1.recoveredFromCorruption, true);
  assert.equal(corrupt1.data.version, SAVE_VERSION);

  const corrupt2 = parseAndMigrateSave(JSON.stringify({ version: 999, coins: -500 }));
  assert.equal(corrupt2.recoveredFromCorruption, true);
  assert.equal(corrupt2.data.coins, createDefaultSaveData().coins);

  // Grant EXP & Coins -> Level Up works
  let save = createDefaultSaveData();
  const gained = grantExpAndCoins(save, 280, 1200);
  save = gained.save;
  assert.ok(gained.reward.leveledUp && save.level >= 2);

  // Buying characters directly with Gold is disabled (Gacha-only)
  const unlocked = unlockCharacterInSave(save, 'aoi');
  assert.equal(unlocked.unlocked, false);
  assert.equal(unlocked.save.coins, save.coins);

  // Upgrade Mei's defense up to per-stat cap (+5) and ensure maxStat cap (95) holds
  for (let i = 0; i < MAX_UPGRADE_PER_STAT + 2; i++) {
    save = upgradeCharacterStatInSave(save, 'mei', 'defense').save;
  }
  assert.equal(save.statUpgrades.mei?.defense, MAX_UPGRADE_PER_STAT);
  const meiBase = ALL_PLAYABLE_CHARACTERS.find((c) => c.id === 'mei')!;
  const upgradedMei = applyUpgradesToCharacter(meiBase, save);
  assert.ok(upgradedMei.attributes.defense <= CONFIG.characterBalance.maxStat);

  // Match rewards scale positively with performance & victory
  const winReward = calculateMatchRewards(
    'tournament',
    true,
    'hard',
    {
      perfectHits: 4,
      goodHits: 5,
      spikesLanded: 4,
      blocksMade: 2,
      aces: 1,
      receivesSucceeded: 5,
      divesMade: 1,
      skillsUsed: 2,
      ralliesPlayed: 8,
      longestRally: 9,
      currentRallyTouches: 0,
      mvpId: 'hana',
      mvpName: 'Hana',
      mvpRole: 'WS',
      mvpScore: 80,
    },
    0,
    0
  );
  assert.ok(winReward.expGained > 100 && winReward.coinsGained > 100);
});
