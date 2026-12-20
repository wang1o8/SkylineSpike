import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { TeamAICoordinator, getAiDiveCooldownSec } from './ai';
import { SoundEngine } from './audio';
import { SFX_EVENT_SPECS } from './audioConfig';
import { VFX_PACK_CATALOG } from './gacha.config';
import {
  getContractFlamePalette,
  getContractImpactDurationSec,
  renderContractPullImpact,
} from './gachaContractStage';
import { GachaRevealCanvasState } from './gachaRevealStage';
import { NPC_HAIR_IDS } from './npcSvgHairCache';
import {
  createDirectionalImpactState,
  resetDirectionalImpact,
  triggerDirectionalImpact,
} from './cameraController';
import { CHARACTERS, LEFT_TEAM_CHARACTERS, RIGHT_TEAM_CHARACTERS } from './characters';
import { AI_CONFIG, CONFIG, PHYSICS_FEEL_PRESETS } from './config';
import { CourtRenderer } from './courtRenderer';
import { ALL_COURT_THEMES } from './courtThemes';
import { isLegacyBakedCrowdSuppressed, setLegacyBakedCrowdSuppressed } from './courts2d/shared25d';
import { EffectsManager } from './effects';
import {
  beginLandingRecovery,
  computeEffectiveAirGravity,
  computeSpikeJumpVelocity,
  stepAerialMovement,
  stepApproachAndJumpState,
} from './jumpController';
import { computeSetLaunch } from './mechanics';
import {
  createBallEntity,
  evaluateUnifiedContactTiming,
  predictBallTrajectory,
  stepBallPhysics,
} from './physics';
import {
  getActiveCharacterVisualStyle,
  setActiveCharacterVisualStyle,
} from './realisticRenderer';
import { createInitialRig, updatePlayerRig } from './rig';
import { createInitialRulesState } from './rules';
import { SfxBufferBank } from './sfxBufferBank';
import { drawSunlitGymSpectatorsAndRailing } from './sunlitGym25d';
import {
  resolveTouchFeedbackPlan,
  selectPrimaryTouchKind,
  type TouchFeedbackPacket,
} from './touchFeedback';
import {
  clearNpcSpriteCache,
  getNpcSpriteCacheStats,
  getVenueNpcLayout,
  neutral,
  sidelines,
  validateVenueNpcLayout,
} from './venue';
import { drawStyledVenueNpc } from './venueNpcRenderer';
import type { CharacterVisualStyleId, Difficulty, PlayerEntity, SetStyle } from './types';

function makePlayer(charId = 'hana', x = 320, isHuman = false): PlayerEntity {
  const base =
    CHARACTERS.find((c) => c.id === charId) ??
    LEFT_TEAM_CHARACTERS.find((c) => c.id === charId) ??
    RIGHT_TEAM_CHARACTERS.find((c) => c.id === charId) ??
    CHARACTERS[0];
  const data = { ...base, isHuman };
  return {
    data,
    x,
    y: CONFIG.court.floorY,
    prevX: x,
    prevY: CONFIG.court.floorY,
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
    stamina: CONFIG.stamina.baseMax,
    maxStamina: CONFIG.stamina.baseMax,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: x,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(),
    spikeWindowPhase: 'none',
    spikeWindowTimer: 0,
    approachStage: 'IDLE',
    approachStageTimer: 0,
    approachMomentum: 0,
    takeoffVx: 0,
    jumpTakeoffBoost: 0,
    landingRecoveryTimer: 0,
    jumpHeldThisJump: false,
  };
}

// ============================================================================
// PHASE 1: CONTROLS, APPROACH, JUMP & BALL PHYSICS
// ============================================================================

test('Phase 1: Approach jump preserves pre-takeoff carry & resists abrupt mid-air reversal vs standing jump', () => {
  const dt = CONFIG.canvas.fixedDt;
  assert.equal(CONFIG.physics.jumpBufferTime, PHYSICS_FEEL_PRESETS.tuned.jumpBufferTime);
  assert.equal(CONFIG.jump.apexGravityScale, PHYSICS_FEEL_PRESETS.tuned.apexGravityScale);

  const runner = makePlayer('hana', 260, true);
  for (let i = 0; i < 18; i++) {
    runner.vx = Math.min(
      CONFIG.physics.playerBaseSpeed,
      runner.vx + CONFIG.physics.playerAccelGround * CONFIG.physics.playerAccelStartMult * dt
    );
    stepApproachAndJumpState(runner, { moveDir: 1, jumpJustPressed: false, jumpHeld: false, dt });
  }
  const preTakeoffVx = runner.vx;
  runner.approachStage = 'PLANT_STEP';
  const takeoff = stepApproachAndJumpState(runner, { moveDir: 1, jumpJustPressed: true, jumpHeld: true, dt });
  assert.equal(takeoff.triggerTakeoff, true);
  assert.ok((runner.takeoffVx ?? 0) > preTakeoffVx * 0.85, 'Takeoff must capture pre-jump horizontal carry');
  assert.equal(runner.coyoteTimer, 0, 'Coyote timer must clear immediately on takeoff');
  assert.equal(runner.jumpBufferTimer, 0, 'Jump buffer must clear immediately on takeoff');

  // Compare mid-air reversal rate: running approach resists sudden backward snap more than standing jump
  runner.grounded = false;
  runner.vy = -400;
  const standing = makePlayer('hana', 260, true);
  standing.grounded = false;
  standing.vx = runner.vx;
  standing.takeoffVx = 0;
  standing.approachMomentum = 0;

  const runnerVxBefore = runner.vx;
  const standVxBefore = standing.vx;
  stepAerialMovement(runner, -1, dt * 4, 1);
  stepAerialMovement(standing, -1, dt * 4, 1);
  const runnerDelta = runnerVxBefore - runner.vx;
  const standDelta = standVxBefore - standing.vx;
  assert.ok(
    runnerDelta < standDelta,
    `Running approach reversal (${runnerDelta.toFixed(1)}) should be damped vs standing (${standDelta.toFixed(1)})`
  );
});

test('Phase 1: Coyote jump triggers strictly once and landing while holding jump never double-jumps', () => {
  const dt = CONFIG.canvas.fixedDt;
  const p = makePlayer('hana', 340, true);
  p.grounded = false;
  p.vy = 20;
  p.coyoteTimer = CONFIG.physics.coyoteTime;

  const first = stepApproachAndJumpState(p, { moveDir: 1, jumpJustPressed: true, jumpHeld: true, dt });
  assert.equal(first.triggerTakeoff, true);
  assert.equal(p.coyoteTimer, 0);

  // Repeating jump input next tick while airborne must NEVER double-jump
  p.vy = 10;
  const second = stepApproachAndJumpState(p, { moveDir: 1, jumpJustPressed: true, jumpHeld: true, dt });
  assert.equal(second.triggerTakeoff, false);

  // Touching down while still holding jump key (jumpJustPressed = false) must NOT auto-jump
  p.grounded = true;
  p.y = CONFIG.court.floorY;
  p.vy = 0;
  beginLandingRecovery(p, 780);
  const landHeld = stepApproachAndJumpState(p, { moveDir: 0, jumpJustPressed: false, jumpHeld: true, dt });
  assert.equal(landHeld.triggerTakeoff, false);
  assert.equal(landHeld.stage, 'LANDING_RECOVERY');
});

test('Phase 1: Normal, topspin, and straight-flight trajectories match predictBallTrajectory & fixed-step 30/60/120 FPS determinism', () => {
  const dt = CONFIG.canvas.fixedDt;

  // 1. Normal parabolic, topspin Magnus, and straight-flight laser trajectories match predictor within 1px
  const configs = [
    { name: 'normal', vx: 520, vy: -320, spin: 0, straight: false },
    { name: 'topspin', vx: 780, vy: -120, spin: 22, straight: false },
    { name: 'straight_laser', vx: 1120, vy: 340, spin: 8, straight: true },
  ];
  for (const cfg of configs) {
    const ball = createBallEntity(540, 260);
    ball.active = true;
    ball.vx = cfg.vx;
    ball.vy = cfg.vy;
    ball.spin = cfg.spin;
    ball.straightFlightActive = cfg.straight;
    const pred = predictBallTrajectory(ball);
    assert.equal(pred.valid, true);

    const live = createBallEntity(540, 260);
    live.active = true;
    live.vx = cfg.vx;
    live.vy = cfg.vy;
    live.spin = cfg.spin;
    live.straightFlightActive = cfg.straight;
    let steps = 0;
    while (steps < 210) {
      steps++;
      const res = stepBallPhysics(live, dt);
      if (res.hitFloor) break;
    }
    assert.ok(
      Math.abs(live.x - pred.landX) < 1.5,
      `${cfg.name}: live landX (${live.x.toFixed(2)}) must match predicted (${pred.landX.toFixed(2)})`
    );
  }

  // 2. Fixed-step accumulator determinism at 30 FPS, 60 FPS, and 120 FPS
  const runAtDisplayFps = (fps: number) => {
    const frameDt = 1 / fps;
    let acc = 0;
    const ball = createBallEntity(540, 270);
    ball.active = true;
    ball.vx = 840;
    ball.vy = 140;
    ball.spin = 12;
    let simTicks = 0;
    for (let f = 0; f < fps * 2; f++) {
      acc += frameDt;
      while (acc >= dt - 1e-9) {
        acc -= dt;
        simTicks++;
        const res = stepBallPhysics(ball, dt);
        if (res.hitFloor) {
          return { simTicks, landX: Number(ball.x.toFixed(3)) };
        }
      }
    }
    return { simTicks, landX: Number(ball.x.toFixed(3)) };
  };

  const r30 = runAtDisplayFps(30);
  const r60 = runAtDisplayFps(60);
  const r120 = runAtDisplayFps(120);
  assert.equal(r30.simTicks, r60.simTicks);
  assert.equal(r60.simTicks, r120.simTicks);
  assert.equal(r30.landX, r60.landX);
  assert.equal(r60.landX, r120.landX);

  // 3. Single source of truth timing evaluation distinguishes early / perfect / late
  const early = evaluateUnifiedContactTiming(-320, 280, 290);
  const perfect = evaluateUnifiedContactTiming(-25, 292, 290);
  const late = evaluateUnifiedContactTiming(340, 315, 290);
  assert.equal(early.timingBias, 'early');
  assert.equal(perfect.grade, 'PERFECT');
  assert.equal(perfect.timingBias, 'perfect');
  assert.equal(late.timingBias, 'late');
  assert.ok(perfect.powerMult > early.powerMult && perfect.blockDamageScale > late.blockDamageScale);
});

// ============================================================================
// PHASE 2: UNIFIED VFX, CAMERA & AUDIO FEEDBACK
// ============================================================================

test('Phase 2: Unified TouchFeedback enforces priority, hitstop caps, <=3% zoom, trail/shake cancellation & Reduced Motion', () => {
  // Priority selection picks highest tier with zero stacking
  assert.equal(selectPrimaryTouchKind(['normal_spike', 'perfect_spike']), 'perfect_spike');
  assert.equal(selectPrimaryTouchKind(['perfect_spike', 'special_skill']), 'special_skill');
  assert.equal(selectPrimaryTouchKind(['block_success', 'block_break']), 'block_break');

  const mkPacket = (overrides: Partial<TouchFeedbackPacket>): TouchFeedbackPacket => ({
    touchId: 1,
    kind: 'normal_spike',
    x: 620,
    y: 260,
    outVx: 980,
    outVy: 280,
    speedPx: 1020,
    speedKmh: 138,
    grade: 'GOOD',
    skillId: null,
    charHeightH: 130,
    color: '#FFD447',
    label: 'SPIKE',
    directionReversed: false,
    ...overrides,
  });

  const rcvPlan = resolveTouchFeedbackPlan(mkPacket({ kind: 'receive', outVx: 240, outVy: -420 }));
  assert.equal(rcvPlan.hitstopSteps, 0);
  assert.equal(rcvPlan.cameraKickPx, 0);
  assert.equal(rcvPlan.cameraZoomBoost, 0);
  assert.equal(rcvPlan.vfxCue, 'short_arc');

  const normPlan = resolveTouchFeedbackPlan(mkPacket({ kind: 'normal_spike', grade: 'GOOD' }));
  assert.ok(normPlan.hitstopSteps >= 0 && normPlan.hitstopSteps <= 1);
  assert.ok(normPlan.trailFadeSec >= 0.08 && normPlan.trailFadeSec <= 0.12);

  const perfPlan = resolveTouchFeedbackPlan(mkPacket({ kind: 'perfect_spike', grade: 'PERFECT', speedKmh: 152 }));
  assert.ok(perfPlan.hitstopSteps >= 2 && perfPlan.hitstopSteps <= 3);
  assert.ok(perfPlan.cameraZoomBoost <= 0.03, 'Perfect Spike zoom must stay <= 3%');
  assert.ok(perfPlan.cueDurationSec >= 0.12 && perfPlan.cueDurationSec <= 0.18);
  assert.equal(perfPlan.vfxCue, 'hand_flash_ring');

  const blkPlan = resolveTouchFeedbackPlan(mkPacket({ kind: 'block_success', outVx: -620, outVy: 340, directionReversed: true }));
  assert.ok(blkPlan.hitstopSteps >= 1 && blkPlan.hitstopSteps <= 2);
  assert.equal(blkPlan.severOldTrail, true);
  assert.equal(blkPlan.cancelPreviousShake, true);
  assert.equal(blkPlan.cameraTrackRebound, true);

  const brkPlan = resolveTouchFeedbackPlan(mkPacket({ kind: 'block_break', outVx: 520, outVy: 400 }));
  assert.ok(brkPlan.hitstopSteps >= 3 && brkPlan.hitstopSteps <= 4);
  assert.ok(brkPlan.audioBgmDuckSec > 0);

  // Reduced Motion disables shake, tilt, zoom & fullscreen flash while preserving distinct contact cues
  const perfReduced = resolveTouchFeedbackPlan(
    mkPacket({ kind: 'perfect_spike', grade: 'PERFECT', speedKmh: 155 }),
    { reducedMotion: true }
  );
  const normReduced = resolveTouchFeedbackPlan(
    mkPacket({ kind: 'normal_spike', grade: 'GOOD' }),
    { reducedMotion: true }
  );
  assert.equal(perfReduced.cameraKickPx, 0);
  assert.equal(perfReduced.cameraTrauma, 0);
  assert.equal(perfReduced.cameraTiltDeg, 0);
  assert.equal(perfReduced.allowFullscreenFlash, false);
  assert.notEqual(perfReduced.vfxCue, normReduced.vfxCue, 'Reduced motion must still distinguish Perfect Spike vs Normal Spike');

  // Spike -> Block reversal cancels leftover directional camera kick cleanly
  const camImpact = createDirectionalImpactState();
  triggerDirectionalImpact(camImpact, 980, 220, 14, 0.03, 620, 260, false);
  assert.ok(camImpact.offsetX > 0);
  resetDirectionalImpact(camImpact);
  triggerDirectionalImpact(camImpact, -680, 320, 8, 0.015, 640, 270, true);
  assert.ok(camImpact.offsetX < 0, 'Block reversal must cancel previous spike kick and kick along rebound vector');

  // EffectsManager keeps strictly ONE active offset callout and honors reducedMotion
  const fx = new EffectsManager();
  fx.setReducedMotion(true);
  assert.equal(fx.triggerBaseImpactFrame('bw', 640, 300, 2), false);
  fx.spawnTouchFeedbackCue(perfReduced, mkPacket({ touchId: 10, kind: 'perfect_spike', label: 'PERFECT · 152 KM/H' }));
  fx.spawnTouchFeedbackCue(blkPlan, mkPacket({ touchId: 11, kind: 'block_success', label: 'BLOCK!' }));
  assert.equal(fx.getActiveCalloutCount(), 1, 'Strictly one active play callout near the play');

  // SoundEngine deduplicates by touchId and runs cleanly when muted
  const sound = new SoundEngine();
  sound.setMuted(true);
  assert.equal(sound.playTouchFeedback(perfPlan, mkPacket({ touchId: 42 })), false);
  sound.setMuted(false);
  const pkt43 = mkPacket({ touchId: 43, kind: 'perfect_spike', grade: 'PERFECT', speedKmh: 152 });
  const plan43 = resolveTouchFeedbackPlan(pkt43);
  assert.equal(sound.playTouchFeedback(plan43, pkt43), true);
  assert.equal(sound.playTouchFeedback(plan43, pkt43), false, 'Duplicate touchId must not re-fire SFX');
});

// ============================================================================
// PHASE 3: TACTICAL & ADAPTIVE AI
// ============================================================================

test('Phase 3: Order-independent scoring, fair kinematic reads, habit adaptation, replay guard, match reset & teammate independence', () => {
  const ai1 = new TeamAICoordinator();
  const ai2 = new TeamAICoordinator();
  const rules = createInitialRulesState('left');
  rules.touchTeam = 'left';
  rules.touchCount = 2;

  const makeTeam = () => [
    makePlayer('hana', 420, true),
    makePlayer('mio', 500, false),
    makePlayer('rin', 560, false),
    makePlayer('sora', 960, false),
    makePlayer('yuki', 840, false),
    makePlayer('kaya', 720, false),
  ];

  const pOrderA = makeTeam();
  const pOrderB = makeTeam().reverse();

  // Make Rin clearly airborne near net
  pOrderA.find((p) => p.data.id === 'rin')!.grounded = false;
  pOrderA.find((p) => p.data.id === 'rin')!.y = CONFIG.court.floorY - 145;
  pOrderB.find((p) => p.data.id === 'rin')!.grounded = false;
  pOrderB.find((p) => p.data.id === 'rin')!.y = CONFIG.court.floorY - 145;

  const ball = createBallEntity(575, 310);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = 40;
  ball.vy = -20;

  const readA = ai1.readOpponentAttack('right', pOrderA, ball, 0.9, 'hard');
  const readB = ai2.readOpponentAttack('right', pOrderB, ball, 0.9, 'hard');
  assert.equal(readA.spiker?.data.id, 'rin');
  assert.equal(readB.spiker?.data.id, 'rin', 'Reordering player list must not change threat target');

  // Fair read: stationary opponent with internal aiDuty='ATTACKER' must NOT be read as jumping threat
  const pFair = makeTeam();
  const hanaFair = pFair.find((p) => p.data.id === 'hana')!;
  hanaFair.x = 300;
  hanaFair.vx = 0;
  hanaFair.grounded = true;
  hanaFair.aiDuty = 'ATTACKER';
  hanaFair.aiState = 'Spike';
  const farBall = createBallEntity(590, 440);
  const fairRead = ai1.readOpponentAttack('right', pFair, farBall, 1.0, 'hard');
  assert.notEqual(fairRead.spiker?.data.id, 'hana', 'Must not read hidden internal aiDuty/aiState');

  // Habit memory: < 3 samples -> 0 shift; >= 3 repeated deep hits -> positive deep shift <= 8% half-court
  const halfCourt = CONFIG.court.rightBoundX - CONFIG.court.netX;
  const maxShift = halfCourt * 0.08 + 0.01;
  const aiAdapt = new TeamAICoordinator();
  assert.equal(aiAdapt.getAdaptiveDefenseShiftPx('right', 'hard'), 0);
  aiAdapt.recordExecutedAttack('left', { category: 'deep', direction: 'line', landX: 1100 });
  aiAdapt.recordExecutedAttack('left', { category: 'deep', direction: 'line', landX: 1110 });
  assert.equal(aiAdapt.getAdaptiveDefenseShiftPx('right', 'hard'), 0, 'Must wait for 3 samples before shifting');
  aiAdapt.recordExecutedAttack('left', { category: 'deep', direction: 'line', landX: 1120 });
  const shiftHard = aiAdapt.getAdaptiveDefenseShiftPx('right', 'hard');
  const shiftEasy = aiAdapt.getAdaptiveDefenseShiftPx('right', 'easy');
  assert.ok(shiftHard > 15 && shiftHard <= maxShift, `Expected deep shift in (15, ${maxShift.toFixed(1)}], got ${shiftHard.toFixed(1)}`);
  assert.ok(shiftEasy < shiftHard, 'Easy difficulty must adapt much less than Hard');

  // Replay guard: must not learn from replays
  const memBeforeReplay = aiAdapt.getAttackHabitMemory('left');
  aiAdapt.recordExecutedAttack('left', { category: 'tip', direction: 'short', landX: 730 }, true);
  assert.equal(aiAdapt.getAttackHabitMemory('left').sampleCount, memBeforeReplay.sampleCount);

  // New match reset clears habit memory completely
  aiAdapt.resetMatchMemory();
  assert.equal(aiAdapt.getAttackHabitMemory('left').sampleCount, 0);
  assert.equal(aiAdapt.getAdaptiveDefenseShiftPx('right', 'hard'), 0);

  // Teammate AI independence: changing opponent difficulty leaves left teammate profile unchanged
  const leftTeammate = makePlayer('mio', 500, false);
  const profEasy = aiAdapt.getDifficultyProfile(leftTeammate, 'easy');
  const profHard = aiAdapt.getDifficultyProfile(leftTeammate, 'hard');
  assert.equal(profEasy.speedMultiplier, profHard.speedMultiplier);
  assert.equal(profEasy.reactionDelay, profHard.reactionDelay);
});

// ============================================================================
// PHASE 4: 14 VENUE NPC LAYOUTS & STYLE SYNCHRONIZATION
// ============================================================================

test('Phase 4: All 14 venues validate cleanly, match reference structures, respect training, and clear NPC cache on style swap', () => {
  assert.equal(ALL_COURT_THEMES.length, 14);
  for (const def of ALL_COURT_THEMES) {
    const check = validateVenueNpcLayout(def.id);
    assert.equal(
      check.valid,
      true,
      `Venue ${def.id} layout violations: ${check.violations.join('; ')}`
    );
    assert.ok(check.totalSpectatorSeats > 0, `Venue ${def.id} must define non-empty spectator zones`);
  }

  // Venue-specific architectural layout guarantees
  const akatsuki = getVenueNpcLayout('skin_akatsuki');
  for (const z of akatsuki.spectatorZones) {
    assert.ok(z.xEnd <= 205 || z.xStart >= 1075, `Akatsuki zone ${z.id} must keep sunset center clear`);
  }

  const kaze = getVenueNpcLayout('skin_kaze');
  const kazeRightSeats = kaze.spectatorZones
    .filter((z) => z.xStart >= 735)
    .reduce((acc, z) => acc + z.seatCount, 0);
  const kazeLeftSeats = kaze.spectatorZones
    .filter((z) => z.xEnd <= 215)
    .reduce((acc, z) => acc + z.seatCount, 0);
  assert.ok(kazeRightSeats > kazeLeftSeats * 2, 'Kaze must keep asymmetric right-offset stand layout');

  const hoshizora = getVenueNpcLayout('skin_hoshizora');
  for (const z of hoshizora.spectatorZones) {
    assert.ok(
      z.xEnd <= 285 || (z.xStart >= 400 && z.xEnd <= 880) || z.xStart >= 995,
      `Hoshizora zone ${z.id} must keep walkway aisles clear`
    );
  }

  const aoba = getVenueNpcLayout('skin_aoba');
  assert.ok(
    aoba.spectatorZones.every((z) => z.footY < aoba.sideline.benchLeft.floorY - 30),
    'Aoba must separate spectators on elevated steps from court-side benches'
  );

  // Headless render smoke test across all 28 (14 venues x 2 styles) combinations + training mode
  const mockCtx = new Proxy(
    {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      font: '',
      textAlign: 'center',
      globalAlpha: 1,
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
    } as unknown as CanvasRenderingContext2D,
    {
      get(target, prop) {
        if (prop in target) return (target as unknown as Record<PropertyKey, unknown>)[prop];
        return () => {};
      },
    }
  );

  const styles: CharacterVisualStyleId[] = ['lineless_spike', 'the_spike_puppet'];
  const mood = neutral();
  mood.cue = 'point';
  mood.age = 0.35;

  for (const style of styles) {
    clearNpcSpriteCache();
    for (const def of ALL_COURT_THEMES) {
      sidelines(mockCtx, def.id, 1.25, mood, false, false, 3, 2, {
        visualStyle: style,
        leftTeamColor: '#E75545',
        rightTeamColor: '#458ACA',
        quality: 'high',
        ballX: 720,
        ballY: 280,
      });
      // Training mode & low quality must also execute cleanly
      sidelines(mockCtx, def.id, 1.25, mood, true, true, 0, 0, {
        visualStyle: style,
        quality: 'low',
      });
    }
    assert.equal(getNpcSpriteCacheStats().activeStyle, style);
  }
});

// ============================================================================
// PHASE 5: AI SPIKE ACCURACY, SLIDE NERF, DUAL-STYLE NPCs & SFX UPGRADE
// ============================================================================

test('AI Spike Fix: 60-set benchmark hits cleanly across open/fast/quick/pipe without air whiffs', () => {
  const styles: SetStyle[] = ['open', 'fast', 'quick', 'pipe'];
  const difficulties: Difficulty[] = ['easy', 'normal', 'hard'];
  const dt = CONFIG.canvas.fixedDt;
  const hitRates: Record<Difficulty, number> = { easy: 0, normal: 0, hard: 0 };

  for (const diff of difficulties) {
    let hits = 0;
    let total = 0;
    for (const style of styles) {
      for (let variant = 0; variant < 5; variant++) {
        total++;
        const ai = new TeamAICoordinator();
        const opp1 = makePlayer('hana', 340, true);
        const opp2 = makePlayer('mio', 460, false);
        const opp3 = makePlayer('rin', 540, false);
        const spiker = makePlayer('sora', CONFIG.court.netX + 340 + (variant - 2) * 18, false);
        const setter = makePlayer('yuki', CONFIG.court.netX + 165, false);
        const mb = makePlayer('kaya', CONFIG.court.netX + 135 + ((variant % 3) - 1) * 15, false);
        const all = [opp1, opp2, opp3, spiker, setter, mb];
        const right = [spiker, setter, mb];

        const ball = createBallEntity(setter.x, CONFIG.court.floorY - 125);
        ball.active = true;
        ball.inPlay = true;
        const setL = computeSetLaunch(setter, ball, style, false, null, 0, 0);
        ball.vx = setL.vx;
        ball.vy = setL.vy;
        ball.lastTouchTeam = 'right';
        ball.lastTouchPlayerId = setter.data.id;
        ball.lastSetStyle = style;

        const rules = createInitialRulesState('right');
        rules.touchTeam = 'right';
        rules.touchCount = 2;

        let contacted = false;
        const prepTimers = new Map<string, number>();
        const contactTimers = new Map<string, number>();

        for (let step = 0; step < 210; step++) {
          const pred = predictBallTrajectory(ball);
          ai.assignTeamResponders(all, ball, pred, rules, diff, dt);

          for (const p of right) {
            if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
            const dec = ai.updatePlayerAI(p, all, ball, pred, rules, diff, dt);
            const speedMult = CONFIG.ai.difficulties[diff].speedMultiplier;
            if (p.grounded) {
              if (dec.moveDir !== 0) {
                p.vx += dec.moveDir * CONFIG.physics.playerAccelGround * dt;
                const maxV = CONFIG.physics.playerBaseSpeed * speedMult;
                p.vx = Math.max(-maxV, Math.min(maxV, p.vx));
              } else {
                p.vx *= Math.exp(-12 * dt);
              }
            } else {
              stepAerialMovement(p, dec.moveDir, dt, speedMult);
            }

            const jumpRes = stepApproachAndJumpState(p, {
              moveDir: dec.moveDir,
              jumpJustPressed: dec.wantsJump,
              jumpHeld: !p.grounded,
              dt,
            });
            if (jumpRes.triggerTakeoff && p.grounded) {
              p.vy = computeSpikeJumpVelocity(p, all, ball);
              p.grounded = false;
              p.jumpHeldThisJump = true;
            }

            if (!p.grounded) {
              p.vy += computeEffectiveAirGravity(p, true) * dt;
              p.y += p.vy * dt;
              if (p.y >= CONFIG.court.floorY) {
                p.y = CONFIG.court.floorY;
                p.vy = 0;
                p.grounded = true;
                beginLandingRecovery(p, 700);
              }
            }
            p.x = Math.max(
              CONFIG.court.netX + 36,
              Math.min(CONFIG.court.rightBoundX - 24, p.x + p.vx * dt)
            );

            if ((p.spikeWindowPhase ?? 'none') === 'none' && dec.actionType === 'SPIKE' && !p.grounded) {
              p.activeAttackType = dec.attackType;
              p.spikeWindowPhase = 'windup';
              prepTimers.set(p.data.id, ai.estimateSpikePrepSec(p, dec.attackType));
              contactTimers.set(p.data.id, CONFIG.spikeWindow.contactWindowSec);
            } else if ((p.spikeWindowPhase ?? 'none') !== 'none') {
              const pt = prepTimers.get(p.data.id) ?? 0;
              if (pt > 0) {
                const nextPt = pt - dt;
                prepTimers.set(p.data.id, nextPt);
                if (nextPt <= 0) {
                  p.spikeWindowPhase = 'contact_window';
                  p.lockedPose = 'spike_swing';
                  p.animLockTimer = 0.16;
                }
              } else {
                const ct = (contactTimers.get(p.data.id) ?? 0) - dt;
                contactTimers.set(p.data.id, ct);
                if (ct <= 0) {
                  p.spikeWindowPhase = 'follow_through';
                }
              }
            }
            updatePlayerRig(p, dt);
          }

          const bStep = stepBallPhysics(ball, dt, all, { enableHitContacts: true });
          if (
            bStep.contactHit &&
            bStep.contactHit.player.data.team === 'right' &&
            bStep.contactHit.hitboxKind === 'spikeHand'
          ) {
            contacted = true;
            break;
          }
          if (bStep.hitFloor) break;
        }
        if (contacted) hits++;
      }
    }
    hitRates[diff] = hits / total;
  }

  assert.ok(
    hitRates.normal >= 0.88,
    `Normal AI spike accuracy must be >= 88%, got ${(hitRates.normal * 100).toFixed(1)}%`
  );
  assert.ok(
    hitRates.hard >= 0.95,
    `Hard AI spike accuracy must be >= 95%, got ${(hitRates.hard * 100).toFixed(1)}%`
  );
  assert.ok(
    hitRates.easy >= 0.8,
    `Easy AI must not chronically whiff air (>= 80% contact), got ${(hitRates.easy * 100).toFixed(1)}%`
  );
});

test('AI Slide Nerf: enforces per-player cooldown, double stamina cost, and difficulty reach caps', () => {
  const ai = new TeamAICoordinator();
  const rules = createInitialRulesState('left');
  rules.touchTeam = 'left';
  rules.touchCount = 1;

  // Verify difficulty cooldown table & left teammate independence
  assert.equal(getAiDiveCooldownSec('right', 'easy'), 4.0);
  assert.equal(getAiDiveCooldownSec('right', 'normal'), 3.2);
  assert.equal(getAiDiveCooldownSec('right', 'hard'), 2.5);
  assert.equal(getAiDiveCooldownSec('left', 'easy'), 3.2);
  assert.equal(getAiDiveCooldownSec('left', 'hard'), 3.2);
  assert.equal(AI_CONFIG.dive.aiDiveStaminaCost, 24);

  const opp1 = makePlayer('hana', 320, true);
  const opp2 = makePlayer('mio', 450, false);
  const opp3 = makePlayer('rin', 540, false);
  const defender = makePlayer('sora', CONFIG.court.netX + 410, false);
  const teammate1 = makePlayer('yuki', CONFIG.court.netX + 200, false);
  const teammate2 = makePlayer('kaya', CONFIG.court.netX + 120, false);
  const all = [opp1, opp2, opp3, defender, teammate1, teammate2];

  const ball = createBallEntity(defender.x - 98, CONFIG.court.floorY - 125);
  ball.active = true;
  ball.inPlay = true;
  ball.vx = -45;
  ball.vy = 340;
  ball.lastTouchTeam = 'left';
  const pred = predictBallTrajectory(ball);

  // 1. Fresh AI with full stamina & 0 cooldown can dive once
  defender.stamina = 100;
  defender.aiDiveCooldown = 0;
  ai.assignTeamResponders(all, ball, pred, rules, 'hard', 1 / 60);
  const firstDec = ai.updatePlayerAI(defender, all, ball, pred, rules, 'hard', 1 / 60);
  assert.equal(firstDec.wantsDive, true, 'Fresh off-cooldown AI should still dive for reachable low ball');

  // 2. While on cooldown (even 0.4s remaining), consecutive slide is strictly blocked!
  defender.aiDiveCooldown = getAiDiveCooldownSec('right', 'hard');
  const blockedDec = ai.updatePlayerAI(defender, all, ball, pred, rules, 'hard', 1 / 60);
  assert.equal(blockedDec.wantsDive, false, 'AI on aiDiveCooldown must NOT spam consecutive slides');

  // 3. Low stamina (< 24) also blocks AI slide
  defender.aiDiveCooldown = 0;
  defender.stamina = AI_CONFIG.dive.aiDiveStaminaCost - 1;
  const tiredDec = ai.updatePlayerAI(defender, all, ball, pred, rules, 'hard', 1 / 60);
  assert.equal(tiredDec.wantsDive, false, 'AI below 24 stamina must NOT dive');
});

test('NPC Style Parity & Legacy Crowd Suppression: dual-style rendering and CourtRenderer auto-sync', () => {
  const prevStyle = getActiveCharacterVisualStyle();
  try {
    setActiveCharacterVisualStyle('lineless_spike');
    const cr = new CourtRenderer();
    assert.equal(cr.visualStyle, 'lineless_spike', 'CourtRenderer must initialize to active global style');

    setActiveCharacterVisualStyle('the_spike_puppet');
    cr.setVisualStyle('the_spike_puppet');
    assert.equal(cr.visualStyle, 'the_spike_puppet');

    // Verify drawStyledVenueNpc produces zero body stroke ink in lineless vs crisp outlines in the_spike_puppet
    const countStrokes = (style: CharacterVisualStyleId): number => {
      let strokes = 0;
      const ctx = new Proxy(
        {
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          lineCap: 'round',
          lineJoin: 'round',
          globalAlpha: 1,
          stroke() {
            strokes++;
          },
          strokeRect() {
            strokes++;
          },
        } as unknown as CanvasRenderingContext2D,
        {
          get(target, prop) {
            if (prop in target) return (target as unknown as Record<PropertyKey, unknown>)[prop];
            return () => {};
          },
        }
      );
      drawStyledVenueNpc(ctx, {
        role: 'sub',
        x: 360,
        y: 500,
        scale: 0.72,
        side: 0,
        variantIndex: 1,
        style,
        state: neutral(),
        timeSec: 1.0,
        energy: 0.2,
        kits: ['#E75545', '#458ACA'],
        detailLod: 'high',
      });
      return strokes;
    };

    const spikeStrokes = countStrokes('the_spike_puppet');
    const linelessStrokes = countStrokes('lineless_spike');
    assert.ok(spikeStrokes >= 12, `the_spike_puppet NPC must draw cel-ink outlines, got ${spikeStrokes}`);
    assert.ok(
      linelessStrokes <= 3 && linelessStrokes < spikeStrokes * 0.25,
      `lineless_spike NPC must omit body/head ink outlines (got ${linelessStrokes} vs ${spikeStrokes})`
    );

    // Verify legacy baked spectator suppression flag suppresses SUNLIT_SPECTATORS without removing railings
    const countArcs = (suppressed: boolean): number => {
      let arcs = 0;
      const ctx = new Proxy(
        {
          fillStyle: '',
          strokeStyle: '',
          lineWidth: 1,
          lineCap: 'round',
          arc() {
            arcs++;
          },
        } as unknown as CanvasRenderingContext2D,
        {
          get(target, prop) {
            if (prop in target) return (target as unknown as Record<PropertyKey, unknown>)[prop];
            return () => {};
          },
        }
      );
      setLegacyBakedCrowdSuppressed(suppressed);
      assert.equal(isLegacyBakedCrowdSuppressed(), suppressed);
      drawSunlitGymSpectatorsAndRailing(ctx, 1280, 1.0, 0, 'gym_morning');
      setLegacyBakedCrowdSuppressed(false);
      return arcs;
    };
    const legacyArcs = countArcs(false);
    const suppressedArcs = countArcs(true);
    assert.ok(
      legacyArcs > 30 && suppressedArcs < legacyArcs * 0.25,
      `Suppressed legacy spectators should drop arc calls dramatically (${legacyArcs} -> ${suppressedArcs})`
    );
  } finally {
    setLegacyBakedCrowdSuppressed(false);
    setActiveCharacterVisualStyle(prevStyle);
  }
});

test('In-Match SFX Upgrade: receive_heavy bank registration and speed-reactive touch audio', () => {
  assert.equal(SFX_EVENT_SPECS.receive_heavy.variants, 3);
  assert.equal(SFX_EVENT_SPECS.receive_heavy.bus, 'sfx');
  const bank = new SfxBufferBank();
  assert.equal(bank.hasRecipe('receive_heavy:0'), true);
  assert.equal(bank.hasRecipe('receive_heavy:1'), true);
  assert.equal(bank.hasRecipe('receive_heavy:2'), true);

  const sound = new SoundEngine();
  sound.setMuted(false);

  const heavyDigPkt: TouchFeedbackPacket = {
    touchId: 501,
    kind: 'receive',
    x: 420,
    y: 520,
    outVx: 240,
    outVy: -520,
    speedPx: 572,
    speedKmh: 76,
    incomingSpeedKmh: 128,
    grade: 'GOOD',
    skillId: null,
    charHeightH: 122,
    color: '#7CE0F9',
    directionReversed: true,
  };
  const heavyPlan = resolveTouchFeedbackPlan(heavyDigPkt);
  assert.equal(sound.playTouchFeedback(heavyPlan, heavyDigPkt), true);
  assert.equal(sound.playTouchFeedback(heavyPlan, heavyDigPkt), false, 'Duplicate touchId must stay blocked');

  const shutDownPkt: TouchFeedbackPacket = {
    ...heavyDigPkt,
    touchId: 502,
    kind: 'block_success',
    grade: 'PERFECT',
    speedKmh: 118,
  };
  const shutDownPlan = resolveTouchFeedbackPlan(shutDownPkt);
  assert.equal(sound.playTouchFeedback(shutDownPlan, shutDownPkt), true);
});

test('Skyline Spike PA Bilingual Audio, 12 Simple NPC SVG Hairs & Gacha Contract Burn', () => {
  // 1. Verify Skyline Spike branding in user-facing shop catalog + bilingual EN/JA WAVs on disk
  assert.equal(
    VFX_PACK_CATALOG.classic_cel.description.includes('Spike Girls'),
    false,
    'User-facing catalog must use Skyline Spike, never Spike Girls'
  );
  assert.ok(VFX_PACK_CATALOG.classic_cel.description.includes('Skyline Spike'));

  const paRoot = path.resolve(process.cwd(), 'public', 'assets', 'court-pa');
  for (const lang of ['en', 'ja'] as const) {
    for (const key of ['opening', 'nice_kill', 'shut_down', 'nice_dig', 'match_point', 'left', 'right', '0', '15']) {
      const f = path.join(paRoot, lang, `${key}.wav`);
      assert.ok(fs.existsSync(f) && fs.statSync(f).size > 2000, `Missing/empty court-pa clip: ${lang}/${key}.wav`);
    }
  }
  const sound = new SoundEngine();
  sound.setCourtPaLanguage('ja');
  assert.equal(sound.getCourtPaLanguage(), 'ja');
  sound.setCourtPaLanguage('en');
  assert.equal(sound.getCourtPaLanguage(), 'en');

  // 2. Verify all 12 dedicated simple NPC SVG hairstyles exist with valid tokens & viewBox
  const hairDir = path.resolve(process.cwd(), 'public', 'assets', 'npc-hair');
  assert.equal(NPC_HAIR_IDS.length, 12);
  for (const id of NPC_HAIR_IDS) {
    const svgPath = path.join(hairDir, `${id}.svg`);
    assert.ok(fs.existsSync(svgPath), `Missing NPC SVG hair: ${id}.svg`);
    const text = fs.readFileSync(svgPath, 'utf8');
    assert.ok(text.includes('viewBox="-24 -24 48 64"'), `${id}.svg must match head-local viewBox`);
    assert.ok(text.includes('id="back-hair"') && text.includes('id="front-hair"'), `${id}.svg missing layer groups`);
    assert.ok(text.includes('#__HAIR_BASE__') && text.includes('#__OUTLINE__'), `${id}.svg missing palette/outline tokens`);
  }

  // 3. Verify Gacha Contract Pull flame palettes (A blue, S purple, S+ gold, SS rainbow) & headless render
  assert.equal(getContractFlamePalette('A').rainbow, false);
  assert.equal(getContractFlamePalette('A').sealPrimary, '#2563EB');
  assert.equal(getContractFlamePalette('S').sealPrimary, '#9333EA');
  assert.equal(getContractFlamePalette('S+').sealPrimary, '#F59E0B');
  assert.equal(getContractFlamePalette('SS').rainbow, true);
  assert.ok(getContractImpactDurationSec('SS') > getContractImpactDurationSec('A'));

  const mockCtx = new Proxy(
    {
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 1,
      lineCap: 'round',
      lineJoin: 'round',
      font: '',
      textAlign: 'center',
      textBaseline: 'middle',
      globalAlpha: 1,
      globalCompositeOperation: 'source-over',
      createLinearGradient: () => ({ addColorStop: () => {} }),
      createRadialGradient: () => ({ addColorStop: () => {} }),
    } as unknown as CanvasRenderingContext2D,
    {
      get(target, prop) {
        if (prop in target) return (target as unknown as Record<PropertyKey, unknown>)[prop];
        return () => {};
      },
    }
  );
  const fx = new GachaRevealCanvasState();
  const rig = createInitialRig();
  let penFired = false;
  let stampFired = false;
  let flameFired = false;
  for (const t of [0.2, 1.1, 1.8, 2.7]) {
    renderContractPullImpact(mockCtx, 1280, 720, t, 'SS', CHARACTERS[0], rig, fx, {
      onPenSign: () => {
        penFired = true;
      },
      onStampSlam: () => {
        stampFired = true;
      },
      onFlameIgnite: () => {
        flameFired = true;
      },
    });
  }
  assert.equal(penFired, true);
  assert.equal(stampFired, true);
  assert.equal(flameFired, true);
});
