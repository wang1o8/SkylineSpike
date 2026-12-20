import assert from 'node:assert/strict';
import test from 'node:test';
import { SoundEngine } from './audio';
import { LEFT_TEAM_CHARACTERS, RIGHT_TEAM_CHARACTERS } from './characters';
import { CONFIG } from './config';
import { EffectsManager } from './effects';
import { computeAirSpikeTimingRatio, evaluateMatchStakes, ReplayBuffer } from './presentation';
import { createInitialRig } from './rig';
import type { PlayerEntity } from './types';

function createMockPlayers(): PlayerEntity[] {
  const roster = [...LEFT_TEAM_CHARACTERS, ...RIGHT_TEAM_CHARACTERS];
  return roster.map((data, idx) => ({
    data,
    x: 200 + idx * 140,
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
    aiTargetX: 200 + idx * 140,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(idx * 0.7),
  }));
}

test('ReplayBuffer records ring frames without exceeding capacity and plays back in order', () => {
  const buffer = new ReplayBuffer(30, 6);
  const players = createMockPlayers();

  // Too few frames refuses playback
  for (let i = 0; i < 10; i++) {
    buffer.record(300 + i * 5, 400 - i * 3, i * 0.1, true, 0, 0, players);
  }
  assert.equal(buffer.startPlayback(24, 0.5, 'TEST', 640, 300), false);
  assert.equal(buffer.isPlaying(), false);

  // Fill beyond capacity to exercise ring wrap-around
  for (let i = 10; i < 50; i++) {
    players[0].x = 200 + i;
    buffer.record(300 + i * 5, 400 - i * 2, i * 0.1, true, 0.05, 1.5, players);
  }

  assert.equal(buffer.getCapacity(), 30);
  assert.equal(buffer.getRecordedCount(), 30);
  assert.equal(buffer.startPlayback(24, 0.5, 'PERFECT SPIKE REPLAY', 720, 280), true);
  assert.equal(buffer.isPlaying(), true);
  assert.equal(buffer.getHighlightLabel(), 'PERFECT SPIKE REPLAY');

  const firstFrame = buffer.getCurrentFrame();
  assert.ok(firstFrame !== null);
  // Last 24 frames of 0..49 start at i = 26 -> ballX = 300 + 26 * 5 = 430
  assert.equal(firstFrame.ballX, 430);
  assert.equal(firstFrame.players[0].x, 226);

  // Step through entire clip until playback auto-completes
  let steps = 0;
  let lastBallX = firstFrame.ballX;
  while (buffer.stepPlayback(1 / 60) && steps < 300) {
    const f = buffer.getCurrentFrame();
    if (f) {
      assert.ok(f.ballX >= lastBallX);
      lastBallX = f.ballX;
    }
    steps += 1;
  }
  assert.equal(buffer.isPlaying(), false);
  assert.ok(lastBallX > firstFrame.ballX);
});

test('evaluateMatchStakes accurately detects normal, match point, and deuce states', () => {
  const normal = evaluateMatchStakes(2, 1, 5);
  assert.equal(normal.isMatchPoint, false);
  assert.equal(normal.matchPointTeam, null);
  assert.equal(normal.isDeuce, false);

  const leftMp = evaluateMatchStakes(4, 2, 5);
  assert.equal(leftMp.isMatchPoint, true);
  assert.equal(leftMp.matchPointTeam, 'left');
  assert.equal(leftMp.isDeuce, false);

  const rightMp = evaluateMatchStakes(3, 4, 5);
  assert.equal(rightMp.isMatchPoint, true);
  assert.equal(rightMp.matchPointTeam, 'right');

  const deuceAdv = evaluateMatchStakes(5, 4, 6);
  assert.equal(deuceAdv.isMatchPoint, true);
  assert.equal(deuceAdv.matchPointTeam, 'left');
  assert.equal(deuceAdv.isDeuce, true);

  const tiedDeuce = evaluateMatchStakes(4, 4, 6);
  assert.equal(tiedDeuce.isMatchPoint, false);
  assert.equal(tiedDeuce.isDeuce, true);
});

test('computeAirSpikeTimingRatio scores jump apex highest and degrades off-timing', () => {
  const apex = computeAirSpikeTimingRatio(12, 248, 250);
  assert.equal(apex.active, true);
  assert.equal(apex.predictedGrade, 'PERFECT');
  assert.ok(apex.quality >= 0.9);

  const early = computeAirSpikeTimingRatio(-620, 365, 250);
  assert.equal(early.active, true);
  assert.equal(early.predictedGrade, 'BAD');
  assert.ok(early.quality < 0.35);

  const far = computeAirSpikeTimingRatio(0, 520, 250);
  assert.equal(far.active, false);
});

test('EffectsManager preserves fixed zero-GC particle pool capacity under heavy burst load', () => {
  const fx = new EffectsManager();
  const initialCap = fx.getPoolCapacity();
  assert.equal(initialCap, CONFIG.juice.particlePoolSize);

  for (let i = 0; i < 40; i++) {
    fx.spawnImpactBurst(640, 300, 'PERFECT', true, 1.2);
    fx.spawnFloorDust(400, CONFIG.court.floorY, 8);
    fx.spawnCallout('PERFECT!', 640, 260, '#FFD447', 1.1);
  }
  fx.update(1 / 60);
  assert.equal(fx.getPoolCapacity(), initialCap);
  fx.clear();
  assert.equal(fx.getPoolCapacity(), initialCap);
});

test('SoundEngine handles menu/match BGM switching, shoe squeaks, and safe headless disposal', () => {
  const sound = new SoundEngine();
  assert.equal(sound.getMusicMode(), 'none');
  sound.setMusicMode('menu');
  assert.equal(sound.getMusicMode(), 'menu');
  sound.setMusicMode('match');
  assert.equal(sound.getMusicMode(), 'match');
  sound.setCrowdAmbience(true);
  sound.playShoeSqueak(0.8);
  sound.playCrowdCheer(0.9);
  sound.playMatchEnd(true);
  sound.dispose();
  assert.equal(sound.getMusicMode(), 'none');
});
