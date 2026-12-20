import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_TRAINING_DRILL_IDS,
  TRAINING_DRILLS,
  TUTORIAL_DRILLS,
  computeTrainingGrade,
  createDefaultTrainingBests,
  evaluateTrainingSession,
  getHigherTrainingGrade,
  getTrainingDrillById,
  getTrainingUnlockStatus,
} from './training';
import { createDefaultSaveData, parseAndMigrateSave } from './progression';
import type { TrainingDrillId } from './types';

test('Training catalog includes 8 interactive tutorial steps and 15 graduated drills (23 total)', () => {
  assert.equal(TRAINING_DRILLS.length, 23);
  assert.equal(ALL_TRAINING_DRILL_IDS.length, 23);
  assert.equal(TUTORIAL_DRILLS.length, 8);

  // Ensure unique IDs and valid tutorial numbering 1..8
  const uniqueIds = new Set(ALL_TRAINING_DRILL_IDS);
  assert.equal(uniqueIds.size, TRAINING_DRILLS.length);

  TUTORIAL_DRILLS.forEach((drill, idx) => {
    assert.equal(drill.tier, 'tutorial');
    assert.equal(drill.tutorialStep, idx + 1);
    assert.equal(drill.alwaysUnlocked, true);
    assert.ok(drill.controlsTip.length > 5);
    assert.ok(drill.touchTip.length > 5);
  });

  // Legacy 5 drills remain present and always unlocked
  const legacyIds: TrainingDrillId[] = ['spike', 'receive', 'serve', 'block', 'timing'];
  for (const id of legacyIds) {
    const drill = getTrainingDrillById(id);
    assert.equal(drill.id, id);
    assert.equal(drill.alwaysUnlocked, true);
  }
});

test('computeTrainingGrade maps composite score and accuracy cleanly across C/B/A/S/S+', () => {
  assert.equal(computeTrainingGrade(95, 92), 'S+');
  assert.equal(computeTrainingGrade(95, 85), 'S'); // accuracy < 90 caps at S
  assert.equal(computeTrainingGrade(84, 80), 'S');
  assert.equal(computeTrainingGrade(74, 70), 'A');
  assert.equal(computeTrainingGrade(58, 50), 'B');
  assert.equal(computeTrainingGrade(40, 30), 'C');
});

test('getHigherTrainingGrade always returns the better grade rank', () => {
  assert.equal(getHigherTrainingGrade(null, 'B'), 'B');
  assert.equal(getHigherTrainingGrade('A', null), 'A');
  assert.equal(getHigherTrainingGrade('B', 'S'), 'S');
  assert.equal(getHigherTrainingGrade('S+', 'S'), 'S+');
  assert.equal(getHigherTrainingGrade('A', 'C'), 'A');
});

test('evaluateTrainingSession computes 6 metrics, grades, and actionable coaching tips', () => {
  const elite = evaluateTrainingSession({
    drillId: 'power_spike_max',
    repsTotal: 8,
    repsCompleted: 8,
    successCount: 8,
    perfectCount: 7,
    goodCount: 1,
    score: 1200,
    maxStreak: 8,
    peakSpeedKmh: 172,
    avgSpeedKmh: 162,
    avgReactionMs: 360,
    elapsedSec: 21.4,
  });

  assert.equal(elite.grade, 'S+');
  assert.equal(elite.accuracyPct, 100);
  assert.ok(elite.timingPct >= 90);
  assert.ok(elite.powerScore >= 95);
  assert.equal(elite.consistencyPct, 100);
  assert.equal(elite.reactionMs, 360);
  assert.equal(elite.completionTimeSec, 21.4);
  assert.ok(elite.improvementTips.length >= 1);

  const struggling = evaluateTrainingSession({
    drillId: 'receive',
    repsTotal: 10,
    repsCompleted: 10,
    successCount: 3,
    perfectCount: 0,
    goodCount: 2,
    score: 180,
    maxStreak: 2,
    peakSpeedKmh: 0,
    avgSpeedKmh: 0,
    avgReactionMs: 1250,
    elapsedSec: 36.8,
  });

  assert.equal(struggling.grade, 'C');
  assert.equal(struggling.accuracyPct, 30);
  assert.ok(struggling.improvementTips.length >= 1);
  assert.ok(struggling.improvementTips.length <= 2);
});

test('getTrainingUnlockStatus enforces progressive tier unlocks while preserving legacy access', () => {
  const fresh = createDefaultTrainingBests();
  const initialStatus = getTrainingUnlockStatus(fresh);

  assert.equal(initialStatus.unlockedTiers.tutorial, true);
  assert.equal(initialStatus.unlockedTiers.beginner, true);
  assert.equal(initialStatus.unlockedTiers.intermediate, false);
  assert.equal(initialStatus.unlockedTiers.advanced, false);
  assert.equal(initialStatus.unlockedTiers.expert, false);
  assert.equal(initialStatus.nextTutorialDrillId, 'tutorial_movement');
  assert.equal(initialStatus.unlockedDrillIds.has('block'), true); // legacy drill stays open
  assert.equal(initialStatus.unlockedDrillIds.has('timing'), true); // legacy drill stays open
  assert.equal(initialStatus.unlockedDrillIds.has('heavy_dig'), false);
  assert.equal(initialStatus.unlockedDrillIds.has('perfect_gauntlet'), false);

  // Clear 2 starter drills -> Intermediate unlocks
  fresh.tutorial_movement = { ...fresh.tutorial_movement, sessionsPlayed: 1, bestAccuracyPct: 100, bestGrade: 'S' };
  fresh.tutorial_jump = { ...fresh.tutorial_jump, sessionsPlayed: 1, bestAccuracyPct: 75, bestGrade: 'A' };
  const afterStarter = getTrainingUnlockStatus(fresh);
  assert.equal(afterStarter.unlockedTiers.intermediate, true);
  assert.equal(afterStarter.unlockedTiers.advanced, false);
  assert.equal(afterStarter.unlockedDrillIds.has('heavy_dig'), true);
  assert.equal(afterStarter.nextTutorialDrillId, 'tutorial_receive');

  // Reach grade >= B on 2 Intermediate drills -> Advanced unlocks
  fresh.heavy_dig = { ...fresh.heavy_dig, sessionsPlayed: 1, bestAccuracyPct: 70, bestGrade: 'B' };
  fresh.float_serve = { ...fresh.float_serve, sessionsPlayed: 1, bestAccuracyPct: 80, bestGrade: 'A' };
  const afterInter = getTrainingUnlockStatus(fresh);
  assert.equal(afterInter.unlockedTiers.advanced, true);
  assert.equal(afterInter.unlockedTiers.expert, false);
  assert.equal(afterInter.unlockedDrillIds.has('power_serve'), true);
  assert.equal(afterInter.unlockedDrillIds.has('power_spike_max'), false);

  // Reach grade >= A on 2 Advanced drills -> Expert unlocks
  fresh.power_serve = { ...fresh.power_serve, sessionsPlayed: 1, bestAccuracyPct: 85, bestGrade: 'A' };
  fresh.timing = { ...fresh.timing, sessionsPlayed: 1, bestAccuracyPct: 90, bestGrade: 'S' };
  const afterAdv = getTrainingUnlockStatus(fresh);
  assert.equal(afterAdv.unlockedTiers.expert, true);
  assert.equal(afterAdv.unlockedDrillIds.has('power_spike_max'), true);
  assert.equal(afterAdv.unlockedDrillIds.has('perfect_gauntlet'), true);
});

test('parseAndMigrateSave preserves legacy 5-drill saves and sanitizes extended Phase 7 fields', () => {
  const legacyPayload = JSON.stringify({
    version: 1,
    coins: 500,
    trainingBests: {
      spike: { bestScore: 840, bestAccuracyPct: 90, bestPerfects: 6, sessionsPlayed: 4 },
      receive: { bestScore: 600, bestAccuracyPct: 80, bestPerfects: 3, sessionsPlayed: 2 },
    },
  });

  const migrated = parseAndMigrateSave(legacyPayload).data;
  assert.equal(migrated.trainingBests.spike.bestScore, 840);
  assert.equal(migrated.trainingBests.spike.bestPerfects, 6);
  assert.equal(migrated.trainingBests.spike.sessionsPlayed, 4);
  assert.equal(migrated.trainingBests.tutorial_movement.sessionsPlayed, 0);
  assert.equal(migrated.trainingBests.perfect_gauntlet.bestGrade, null);

  // Full round-trip with Phase 7 extended fields
  const base = createDefaultSaveData();
  base.trainingBests.power_spike_max = {
    bestScore: 1120,
    bestAccuracyPct: 100,
    bestPerfects: 7,
    sessionsPlayed: 3,
    bestGrade: 'S+',
    bestStreak: 8,
    fastestTimeSec: 19.6,
    bestPeakSpeedKmh: 174,
    bestTimingPct: 96,
  };
  const roundTripped = parseAndMigrateSave(JSON.stringify(base)).data;
  assert.deepEqual(roundTripped.trainingBests.power_spike_max, base.trainingBests.power_spike_max);
});
