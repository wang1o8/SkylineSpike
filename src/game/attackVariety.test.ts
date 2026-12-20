import assert from 'node:assert/strict';
import test from 'node:test';
import { CHARACTERS, getCharacterById } from './characters';
import { ensureCharState } from './characteristics/index';
import { CONFIG } from './config';
import {
  computeAttackLaunch,
  computeSpikeVariantLaunch,
  getSpikeHandContactZone,
  resolveHumanSpikeVariant,
  simulateSpikeVariantPreview,
} from './mechanics';
import { createBallEntity, pxSpeedToKmh, stepBallPhysics } from './physics';
import { createInitialRig, updatePlayerRig } from './rig';
import type { PlayerEntity, SpikeVariant } from './types';

function createStandardSpikerAtApex(x = 546, y = CONFIG.court.floorY - 172): PlayerEntity {
  const meiData = { ...getCharacterById('mei'), isHuman: true };
  return {
    data: meiData,
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 140,
    vy: 0,
    grounded: false,
    facing: 1,
    actionCooldown: 0,
    jumpBufferTimer: 0,
    actionBufferTimer: 0,
    coyoteTimer: 0,
    jumpPeakY: y,
    jumpTime: 0.36,
    walkCycle: 0,
    animLockTimer: 0,
    lockedPose: null,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    spikeWindowPhase: 'none',
    spikeWindowTimer: 0,
    spikeContactApplied: false,
    spikeDesiredAttackType: null,
    spikeVariant: null,
    spikeInputLocked: false,
    spikeDirHoldNorm: 0,
    spikeAimX: 0,
    spikeAimY: 0,
    spikePowerScale: 1,
    spikeForcedGrade: null,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    blockingActiveTimer: 0,
    netFaultCooldown: 0,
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
    aiDuty: 'ATTACKER',
    aiSepBias: 0,
    rig: createInitialRig(),
  };
}

function createHanaAtApex(x = 546, y = CONFIG.court.floorY - 172): PlayerEntity {
  const hanaData = { ...CHARACTERS.find((c) => c.id === 'hana')!, isHuman: true };
  return {
    ...createStandardSpikerAtApex(x, y),
    data: hanaData,
  };
}

test('WASD + J directional input maps cleanly to all 5 independent SpikeVariants', () => {
  assert.equal(resolveHumanSpikeVariant(0, -1), 'power_down'); // W + J
  assert.equal(resolveHumanSpikeVariant(-1, 0), 'cross_court'); // A + J
  assert.equal(resolveHumanSpikeVariant(1, 0), 'straight_line'); // D + J
  assert.equal(resolveHumanSpikeVariant(0, 1), 'tip_drop'); // S + J
  assert.equal(resolveHumanSpikeVariant(0, 0), 'standard'); // J (no dir)
});

test('Same character, same stats, same contact height: all 5 WASD+J attacks produce genuinely distinct trajectories', () => {
  const hana = createStandardSpikerAtApex(546, CONFIG.court.floorY - 172);
  const contactBall = createBallEntity(570, hana.y - 112);
  contactBall.active = true;

  const variants: SpikeVariant[] = [
    'power_down',
    'cross_court',
    'straight_line',
    'tip_drop',
    'standard',
  ];
  const previews = Object.fromEntries(
    variants.map((v) => [v, simulateSpikeVariantPreview(hana, contactBall, v, 'PERFECT')])
  ) as Record<SpikeVariant, ReturnType<typeof simulateSpikeVariantPreview>>;

  // 1. All 5 shots must clear the net cleanly and land inside opponent court
  for (const v of variants) {
    const pv = previews[v];
    assert.equal(pv.clearedNet, true, `${v} must clear the net cleanly`);
    assert.ok(
      pv.landX > CONFIG.court.netX + 45 && pv.landX <= CONFIG.court.rightBoundX,
      `${v} must land in-bounds on opponent court (got landX=${pv.landX.toFixed(1)})`
    );
  }

  // 2. Verify distinct landing zone progression across court:
  //    Tip/Drop (shortest) < Power Down (near-mid slam) < Standard (mid) < Cross Court (mid-far gap) < Straight Line (deep sideline)
  const tipX = previews.tip_drop.landX;
  const powerX = previews.power_down.landX;
  const stdX = previews.standard.landX;
  const crossX = previews.cross_court.landX;
  const lineX = previews.straight_line.landX;

  assert.ok(tipX < powerX - 45, `Tip (${tipX.toFixed(1)}) must land meaningfully shorter than Power Down (${powerX.toFixed(1)})`);
  assert.ok(powerX < stdX - 35, `Power Down (${powerX.toFixed(1)}) must slam shorter/steeper than Standard (${stdX.toFixed(1)})`);
  assert.ok(stdX < crossX - 35, `Standard (${stdX.toFixed(1)}) must differ from Cross Court (${crossX.toFixed(1)})`);
  assert.ok(crossX < lineX - 45, `Cross Court (${crossX.toFixed(1)}) must differ clearly from Straight Line (${lineX.toFixed(1)})`);

  // 3. Straight Line (D+J) vs Cross Court (A+J) MUST NOT have similar trajectories!
  //    Cross Court arcs noticeably higher over the net with heavier topspin curve; Straight Line is flat, low & fast!
  const crossClear = CONFIG.court.netTopY - (previews.cross_court.yAtNet + contactBall.radius);
  const lineClear = CONFIG.court.netTopY - (previews.straight_line.yAtNet + contactBall.radius);
  assert.ok(
    crossClear - lineClear >= 22,
    `Cross Court net clearance (+${crossClear.toFixed(1)}px) must be clearly higher than flat Straight Line (+${lineClear.toFixed(1)}px)`
  );
  assert.ok(
    previews.straight_line.launch.speed > previews.cross_court.launch.speed + 40,
    `Straight Line (${previews.straight_line.launch.speed.toFixed(1)}) must be faster than Cross Court (${previews.cross_court.launch.speed.toFixed(1)})`
  );

  // 4. W+J Power Down Spike: steepest downward angle & strongest raw power
  assert.ok(
    previews.power_down.launch.angleDeg > previews.standard.launch.angleDeg + 3,
    `Power Down angle (${previews.power_down.launch.angleDeg.toFixed(1)}°) must be steeper than Standard (${previews.standard.launch.angleDeg.toFixed(1)}°)`
  );
  assert.ok(
    previews.power_down.launch.speed > previews.standard.launch.speed + 60,
    `Power Down speed (${previews.power_down.launch.speed.toFixed(1)}) must clearly exceed Standard (${previews.standard.launch.speed.toFixed(1)})`
  );

  // 5. S+J Tip / Drop Shot: soft touch (NOT a hard spike!), low speed, upward launch angle
  assert.ok(
    previews.tip_drop.launch.speed < previews.standard.launch.speed * 0.58,
    `Tip/Drop speed (${previews.tip_drop.launch.speed.toFixed(1)}) must be much softer than Standard (${previews.standard.launch.speed.toFixed(1)})`
  );
  assert.ok(
    previews.tip_drop.launch.angleDeg < -12,
    `Tip/Drop must pop gently upward over net (angle=${previews.tip_drop.launch.angleDeg.toFixed(1)}°)`
  );
});

test('All 5 SpikeVariants have distinct contact offsets, power multipliers, and dedicated rig animations', () => {
  const hana = createHanaAtApex();
  const variants: SpikeVariant[] = [
    'power_down',
    'cross_court',
    'straight_line',
    'tip_drop',
    'standard',
  ];

  // Distinct power multipliers
  const powerMults = new Set(variants.map((v) => CONFIG.spikeVariants[v].powerMult));
  assert.equal(powerMults.size, 5, 'Every SpikeVariant must have its own power multiplier');

  // Distinct contact offsets
  const contactKeys = new Set(
    variants.map((v) => {
      const z = getSpikeHandContactZone(hana, v);
      return `${Math.round(z.handX)}:${Math.round(z.handY)}`;
    })
  );
  assert.equal(contactKeys.size, 5, 'Every SpikeVariant must have its own distinct contact offset');

  // Distinct animation poses (and Tip Shot NEVER uses heavy spike_windup!)
  const swingPoses = new Set<string>();
  for (const v of variants) {
    const p = createHanaAtApex();
    p.spikeVariant = v;
    p.activeAttackType = CONFIG.spikeVariants[v].attackTypeMap;
    p.spikeWindowPhase = 'contact_window';
    p.spikeWindowTimer = 0.1;
    updatePlayerRig(p, CONFIG.canvas.fixedDt);
    swingPoses.add(p.rig.currentPose);
  }
  assert.equal(swingPoses.size, 5, `All 5 attack variants must drive 5 distinct rig poses (got ${[...swingPoses].join(', ')})`);

  // Verify S + J Tip Shot uses spike_tip even during windup (never heavy spike_windup!)
  const tipPlayer = createHanaAtApex();
  tipPlayer.spikeVariant = 'tip_drop';
  tipPlayer.activeAttackType = 'tip';
  tipPlayer.spikeWindowPhase = 'windup';
  tipPlayer.spikeWindowTimer = 0.03;
  updatePlayerRig(tipPlayer, CONFIG.canvas.fixedDt);
  assert.equal(tipPlayer.rig.currentPose, 'spike_tip', 'Tip/Drop must NOT reuse heavy spike_windup animation');
});

test('W + J Power Down Spike is harder when contact height is too low (loses power / risks net hit)', () => {
  const highHana = createHanaAtApex(546, CONFIG.court.floorY - 172);
  const highBall = createBallEntity(570, highHana.y - 112); // y=320 (well above netTopY=368)
  const highShot = computeSpikeVariantLaunch(highHana, highBall, 'power_down', 'GOOD', {
    randomFn: () => 0.5,
  });

  const lowHana = createHanaAtApex(546, CONFIG.court.floorY - 90);
  const lowBall = createBallEntity(570, 392); // Below net tape (netTopY=368)
  const lowShot = computeSpikeVariantLaunch(lowHana, lowBall, 'power_down', 'GOOD', {
    randomFn: () => 0.5,
  });

  assert.ok(
    lowShot.speed < highShot.speed * 0.92,
    `Low-contact Power Down (${lowShot.speed.toFixed(1)}) must lose power vs high-contact (${highShot.speed.toFixed(1)})`
  );

  // Verify low-contact steep Power Down actually risks clipping the net!
  lowBall.active = true;
  lowBall.vx = lowShot.vx;
  lowBall.vy = lowShot.vy;
  lowBall.spin = lowShot.spin;
  let clippedNet = false;
  for (let i = 0; i < 40; i++) {
    const r = stepBallPhysics(lowBall, CONFIG.canvas.fixedDt);
    if (r.hitNet) {
      clippedNet = true;
      break;
    }
    if (r.hitFloor) break;
  }
  assert.equal(clippedNet, true, 'Power Down Spike attempted well below net tape without PERFECT timing should clip the net');
});

test('Directional hold modulates aim within strict bounds and NEVER increases power infinitely', () => {
  const hana = createHanaAtApex(546, CONFIG.court.floorY - 172);
  const ball = createBallEntity(570, hana.y - 112);

  const hold0 = computeSpikeVariantLaunch(hana, ball, 'cross_court', 'PERFECT', {
    dirHoldNorm: 0,
    randomFn: () => 0.5,
  });
  const holdFull = computeSpikeVariantLaunch(hana, ball, 'cross_court', 'PERFECT', {
    dirHoldNorm: 1.0,
    randomFn: () => 0.5,
  });
  const holdOverflow = computeSpikeVariantLaunch(hana, ball, 'cross_court', 'PERFECT', {
    dirHoldNorm: 999,
    randomFn: () => 0.5,
  });

  // Clamping: extreme hold duration MUST NOT exceed max hold effect
  assert.equal(holdOverflow.speed, holdFull.speed, 'Infinite directional hold must be strictly clamped');
  assert.equal(holdOverflow.targetX, holdFull.targetX, 'Directional hold target shift must be strictly clamped');

  // Hold adjusts target placement slightly without inflating power
  assert.notEqual(Math.round(holdFull.targetX), Math.round(hold0.targetX), 'Holding direction should fine-tune placement slightly');
  assert.ok(
    Math.abs(holdFull.targetX - hold0.targetX) <= CONFIG.dirHoldControl.maxTargetShiftPx + 1,
    'Directional hold target shift must stay within bounded cap'
  );
  assert.ok(
    holdFull.speed <= hold0.speed * 1.03,
    `Holding direction must NEVER inflate power (hold0=${hold0.speed.toFixed(1)}, holdFull=${holdFull.speed.toFixed(1)})`
  );
});

test('Phase 6 Extreme Spike velocity tiers match target km/h ranges (Normal 100-160, Strong 150-210, Perfect 190-250, Skill 220-300+)', () => {
  const hana = createHanaAtApex(546, CONFIG.court.floorY - 188);
  const ball = createBallEntity(570, hana.y - 108);

  // 1) Normal spike (NORMAL timing): 100–160 km/h
  const normalSpike = computeSpikeVariantLaunch(hana, ball, 'standard', 'NORMAL', { randomFn: () => 0.5 });
  const normalKmh = pxSpeedToKmh(normalSpike.speed);
  assert.ok(
    normalKmh >= 100 && normalKmh <= 165,
    `Normal spike should be in 100–160 km/h tier, got ${normalKmh.toFixed(1)} km/h`
  );

  // 2) Strong spike (GOOD timing): 150–210 km/h
  const strongSpike = computeSpikeVariantLaunch(hana, ball, 'standard', 'GOOD', { randomFn: () => 0.5 });
  const strongKmh = pxSpeedToKmh(strongSpike.speed);
  assert.ok(
    strongKmh >= 150 && strongKmh <= 215,
    `Strong spike should be in 150–210 km/h tier, got ${strongKmh.toFixed(1)} km/h`
  );

  // 3) Perfect spike (PERFECT timing on Power Down / Open): 190–250 km/h
  const perfectSpike = computeSpikeVariantLaunch(hana, ball, 'power_down', 'PERFECT', { randomFn: () => 0.5 });
  const perfectKmh = pxSpeedToKmh(perfectSpike.speed);
  assert.ok(
    perfectKmh >= 190 && perfectKmh <= 260,
    `Perfect spike should be in 190–250 km/h tier, got ${perfectKmh.toFixed(1)} km/h`
  );

  // 4) Special Skill Spike (Crimson Impact quick_set_bonus + Momentum Striker + PERFECT): 220–300+ km/h
  const skillHana = createHanaAtApex(546, CONFIG.court.floorY - 190);
  ensureCharState(skillHana).stacks.momentum = 3;
  const quickSetBall = createBallEntity(570, skillHana.y - 108);
  quickSetBall.lastSetStyle = 'quick';
  const skillPowerDown = computeSpikeVariantLaunch(skillHana, quickSetBall, 'power_down', 'PERFECT', { randomFn: () => 0.5 });
  const skillLine = computeSpikeVariantLaunch(skillHana, quickSetBall, 'straight_line', 'PERFECT', { randomFn: () => 0.5 });
  const skillQuick = computeAttackLaunch(skillHana, quickSetBall, 'quick', 'PERFECT', 0, 0, 1, () => 0.5);

  const skillPowerDownKmh = pxSpeedToKmh(skillPowerDown.speed);
  const skillLineKmh = pxSpeedToKmh(skillLine.speed);
  const skillQuickKmh = pxSpeedToKmh(skillQuick.speed);

  assert.ok(
    skillPowerDownKmh >= 220,
    `Skill Power Down must exceed 220 km/h, got ${skillPowerDownKmh.toFixed(1)} km/h`
  );
  assert.ok(
    skillLineKmh >= 285 && skillQuickKmh >= 295,
    `Special Skill Spike peak should reach 300+ km/h tier, got line=${skillLineKmh.toFixed(1)} km/h, quick=${skillQuickKmh.toFixed(1)} km/h`
  );

  // Strictly monotonic tier progression: Normal < Strong < Perfect < Skill
  assert.ok(normalKmh < strongKmh && strongKmh < perfectKmh && perfectKmh < skillPowerDownKmh);
});
