import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import { LEFT_TEAM_CHARACTERS, RIGHT_TEAM_CHARACTERS } from './characters';
import { computeMaxStamina } from './characterSystem';
import { createInitialCharacterRuntimeState } from './characteristics/index';
import { createBallEntity } from './physics';
import { createInitialRig } from './rig';
import type { CharacterData, PlayerEntity } from './types';
import {
  DEFAULT_PC_CONTROL_PRESET,
  PC_CONTROL_PRESET_LIST,
  getPcActionLabel,
  getPcContextualHint,
  getPcPresetBindings,
  getTitleShortcutHint,
  matchesPcKeyboardAction,
  matchesPcMouseAction,
  sanitizePcControlPreset,
} from './pcControls';
import {
  AUTO_CONTROL_SLOTS,
  BASIC_CONTROL_SLOTS,
  DETAILED_CONTROL_SLOTS,
  createDefaultMobileControlSettings,
  switchTouchControlMode,
} from './mobileControls';
import {
  applyBlockBreakShieldDamage,
  applyReceiveToTeamShield,
  computeReceiveShieldDamage,
  computeTeamMaxShield,
  createInitialTeamShieldState,
  healTeamShield,
  recoverTeamShieldBetweenPoints,
  reduceRallyBreakCountOnNetClear,
  tickTeamShieldTimers,
} from './teamShield';
import { computeReceiveLaunch, resolveSpikeDepthBand } from './mechanics';
import {
  TUTORIAL_STEPS,
  buildPcTutorialHint,
  buildTutorialHudState,
  createInitialTutorialSession,
} from './tutorial';
import { TRAINING_DRILLS, getDrillControlHint } from './training';

function makePlayer(base: CharacterData, x: number, y: number): PlayerEntity {
  const maxStamina = computeMaxStamina(base);
  return {
    data: base,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: base.team === 'left' ? 1 : -1,
    grounded: y >= CONFIG.court.floorY - 1,
    jumpPeakY: y,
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
    aiTargetX: x,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(0),
    prevX: x,
    prevY: y,
    charState: createInitialCharacterRuntimeState(),
    spikeVariant: null,
  };
}

test('PC control presets: 3 presets enforce strict single-key/button bindings and sanitize unknown values', () => {
  assert.equal(DEFAULT_PC_CONTROL_PRESET, 'wasd_jkl');
  assert.equal(PC_CONTROL_PRESET_LIST.length, 3);
  assert.equal(sanitizePcControlPreset('invalid_preset'), 'wasd_jkl');
  assert.equal(sanitizePcControlPreset('arrows_zxc'), 'arrows_zxc');
  assert.equal(sanitizePcControlPreset('wasd_mouse'), 'wasd_mouse');

  // wasd_jkl bindings
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'moveLeft', 'KeyA'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'moveLeft', 'ArrowLeft'), false);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'spike', 'KeyJ'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'spike', 'Space'), false);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'rcv', 'KeyK'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'slide', 'KeyL'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'block', 'KeyW'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'skill', 'KeyU'), true);

  // arrows_zxc bindings
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'moveLeft', 'ArrowLeft'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'moveRight', 'ArrowRight'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'spike', 'KeyZ'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'rcv', 'KeyX'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'slide', 'KeyC'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'block', 'ArrowUp'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'skill', 'KeyA'), true);

  // wasd_mouse bindings
  assert.equal(matchesPcMouseAction('wasd_mouse', 'spike', 0), true);
  assert.equal(matchesPcMouseAction('wasd_mouse', 'rcv', 2), true);
  assert.equal(matchesPcKeyboardAction('wasd_mouse', 'slide', 'ShiftLeft'), true);
  assert.equal(matchesPcKeyboardAction('wasd_mouse', 'block', 'Space'), true);
  assert.equal(matchesPcKeyboardAction('wasd_mouse', 'skill', 'KeyE'), true);

  // Custom keymap override hook works cleanly
  const custom = getPcPresetBindings('wasd_jkl', {
    skill: { codes: ['KeyQ'], label: 'Q', compactLabel: 'Q' },
  });
  assert.equal(custom.skill.label, 'Q');

  // Title shortcut & contextual hints reflect selected preset strictly (no multi-key slashes)
  const hintArrows = getTitleShortcutHint('arrows_zxc');
  assert.ok(hintArrows.includes('←/→'));
  assert.ok(hintArrows.includes('Z Nhảy/Đập'));
  assert.ok(hintArrows.includes('X Đỡ/Chuyền'));
  assert.equal(hintArrows.includes('J/Space'), false);

  const ctxMouse = getPcContextualHint({
    preset: 'wasd_mouse',
    mode: 'quick',
    rallyPhase: 'serve_ready',
    isHumanServing: true,
    serveState: 'SERVE_READY',
    humanGrounded: true,
    humanNearNet: false,
    ballOnOurSide: true,
    touchCount: 0,
    hasActiveSkill: true,
    touchActive: false,
    touchMode: 'basic',
  });
  assert.ok(ctxMouse.includes('Chuột phải'));
  assert.ok(ctxMouse.includes('Chuột trái'));
});

test('Mobile control modes expose streamlined button layouts without redundant buttons', () => {
  const settings = createDefaultMobileControlSettings();
  assert.equal(settings.controlMode, 'basic');
  // basic: joystick + 3 right buttons (action, rcv, slide) + skill
  assert.deepEqual([...BASIC_CONTROL_SLOTS], ['joystick', 'action', 'rcv', 'slide', 'skill']);
  // detailed: joystick + 4 right buttons (spike, rcv, slide, block) + skill
  assert.deepEqual([...DETAILED_CONTROL_SLOTS], ['joystick', 'spike', 'rcv', 'slide', 'block', 'skill']);
  // auto: 2 bottom-left (slide, short_spike) + 2 bottom-right (rcv, long_spike) + skill (no 5th block)
  assert.deepEqual([...AUTO_CONTROL_SLOTS], ['slide', 'short_spike', 'rcv', 'long_spike', 'skill']);
  assert.equal((AUTO_CONTROL_SLOTS as readonly string[]).includes('block'), false);

  const switched = switchTouchControlMode(settings, 'auto');
  assert.equal(switched.controlMode, 'auto');
});

test('Team Guard Shield: balanced baseMax 145, timing multipliers, Block Break >= 1 clamp, and 3-tier escalating Shield Break', () => {
  assert.equal(CONFIG.teamShield.baseMax, 145);
  assert.equal(CONFIG.teamShield.gradeDrainMult.PERFECT, 0.5);
  assert.equal(CONFIG.teamShield.gradeDrainMult.GOOD, 0.8);
  assert.equal(CONFIG.teamShield.gradeDrainMult.NORMAL, 1.05);
  assert.equal(CONFIG.teamShield.gradeDrainMult.BAD, 1.25);
  assert.equal(CONFIG.teamShield.breakTriggerCooldownSec, 0.45);
  assert.equal(CONFIG.teamShield.loserBrokenRestoreRatio, 0.5);

  const shieldState = createInitialTeamShieldState(LEFT_TEAM_CHARACTERS, RIGHT_TEAM_CHARACTERS);
  const defender = makePlayer(LEFT_TEAM_CHARACTERS[0], 280, CONFIG.court.floorY);
  assert.ok(computeTeamMaxShield(LEFT_TEAM_CHARACTERS) >= 120);

  // Perfect receive drains significantly less than Bad receive
  const dmgPerfect = computeReceiveShieldDamage(defender, 960, 88, 'PERFECT', 1.0);
  const dmgBad = computeReceiveShieldDamage(defender, 960, 88, 'BAD', 1.0);
  assert.ok(dmgPerfect < dmgBad * 0.5);

  // Block Break damage clamps remaining shield to >= 1 (never triggers mid-air Shield Break)
  shieldState.left = 8;
  const blockRes = applyBlockBreakShieldDamage(shieldState, defender, 1080, 95, 1.25);
  assert.equal(blockRes.shieldRemaining, 1);
  assert.equal(blockRes.shieldBroken, false);

  // Tier 1 Shield Break triggers when shield hits 0
  const break1 = applyReceiveToTeamShield(shieldState, defender, 1050, 92, 'NORMAL', () => 0.9, 1.1);
  assert.equal(break1.shieldBroken, true);
  assert.equal(break1.shieldBreakLevel, 1);
  assert.equal(break1.breakTriggerCounted, true);
  assert.equal(shieldState.leftRallyBreakCount, 1);

  // Immediate follow-up within 0.45s debounce cooldown does NOT increment tier
  const debounced = applyReceiveToTeamShield(shieldState, defender, 1000, 90, 'NORMAL', () => 0.9, 1.0);
  assert.equal(debounced.shieldBroken, true);
  assert.equal(debounced.shieldBreakLevel, 1);
  assert.equal(debounced.breakTriggerCounted, false);
  assert.equal(shieldState.leftRallyBreakCount, 1);

  // Clearing the net while shield is still 0 must NOT reset rallyBreakCount (so Tier 1 -> 2 -> 3 escalates in real rallies)
  assert.equal(reduceRallyBreakCountOnNetClear(shieldState, 'left'), 1);
  assert.equal(shieldState.leftRallyBreakCount, 1);

  // After cooldown expires (> 0.45s), consecutive break escalates to Tier 2, then Tier 3 even across net clears
  tickTeamShieldTimers(shieldState, 0.5);
  const break2 = applyReceiveToTeamShield(shieldState, defender, 1050, 92, 'NORMAL', () => 0.9, 1.0);
  assert.equal(break2.shieldBreakLevel, 2);
  assert.equal(break2.breakTriggerCounted, true);
  assert.equal(reduceRallyBreakCountOnNetClear(shieldState, 'left'), 2);

  tickTeamShieldTimers(shieldState, 0.5);
  const break3 = applyReceiveToTeamShield(shieldState, defender, 1050, 92, 'NORMAL', () => 0.9, 1.0);
  assert.equal(break3.shieldBreakLevel, 3);
  assert.equal(break3.breakTriggerCounted, true);
  assert.equal(reduceRallyBreakCountOnNetClear(shieldState, 'left'), 3);

  // Healing shield > 0 resets rally break escalation cleanly
  healTeamShield(shieldState, 'left', 25);
  assert.ok(shieldState.left > 0);
  assert.equal(shieldState.leftRallyBreakCount, 0);

  // Point loss after a Shield Break restores 50% of max shield and resets rally counters
  shieldState.left = 0;
  shieldState.leftBrokenInRally = true;
  shieldState.leftRallyBreakCount = 2;
  recoverTeamShieldBetweenPoints(shieldState, 'right');
  assert.equal(shieldState.left, Math.round(shieldState.maxLeft * 0.5));
  assert.equal(shieldState.leftRallyBreakCount, 0);
  assert.equal(shieldState.leftBrokenInRally, false);
});

test('Shield Break receive physics escalates recoil from Tier 1 to Tier 3 and diverges from clean setter pass', () => {
  const defender = makePlayer(LEFT_TEAM_CHARACTERS[0], 320, CONFIG.court.floorY);
  const ball = createBallEntity(332, CONFIG.court.floorY - 62);
  ball.vx = -620;
  ball.vy = 240;
  const setterX = 500;

  const clean = computeReceiveLaunch(defender, ball, setterX, 'PERFECT', 0, () => 0.5, {
    isShieldBreak: false,
    shieldBreakLevel: 0,
  });
  const tier1 = computeReceiveLaunch(defender, ball, setterX, 'BAD', 0, () => 0.5, {
    isShieldBreak: true,
    shieldBreakLevel: 1,
  });
  const tier2 = computeReceiveLaunch(defender, ball, setterX, 'BAD', 0, () => 0.5, {
    isShieldBreak: true,
    shieldBreakLevel: 2,
  });
  const tier3 = computeReceiveLaunch(defender, ball, setterX, 'BAD', 0, () => 0.5, {
    isShieldBreak: true,
    shieldBreakLevel: 3,
  });

  // Clean pass moves forward toward setterX (positive vx on left team); Shield Break recoils backward monotonically
  assert.ok(clean.vx > 0);
  assert.ok(tier1.vx < 0);
  assert.ok(tier2.vx < tier1.vx);
  assert.ok(tier3.vx < tier2.vx);

  // Softened stagger & knockback progression across Tier 1 -> 2 -> 3
  const { tier1: t1, tier2: t2, tier3: t3 } = CONFIG.teamShield.breakTiers;
  assert.ok(t1.staggerSec < t2.staggerSec && t2.staggerSec < t3.staggerSec);
  assert.ok(t1.knockbackVx < t2.knockbackVx && t2.knockbackVx < t3.knockbackVx);
});

test('Spike depth bands separate Short, Mid, and Deep cleanly via direction or ball offset', () => {
  const spiker = makePlayer(LEFT_TEAM_CHARACTERS[0], 500, CONFIG.court.floorY - 120);
  const neutralBall = createBallEntity(502, 340);
  assert.equal(resolveSpikeDepthBand(spiker, neutralBall, 1), 'short');
  assert.equal(resolveSpikeDepthBand(spiker, neutralBall, 0), 'mid');
  assert.equal(resolveSpikeDepthBand(spiker, neutralBall, -1), 'deep');
  // Mobile explicit overrides
  assert.equal(resolveSpikeDepthBand(spiker, neutralBall, 0, 'short'), 'short');
  assert.equal(resolveSpikeDepthBand(spiker, neutralBall, 0, 'deep'), 'deep');
});

test('Tutorial & all 23 Training drills dynamically adapt control hints across PC presets and Mobile modes', () => {
  const session = createInitialTutorialSession();
  assert.equal(TUTORIAL_STEPS.length, 6);

  // PC hints update cleanly per preset with zero legacy multi-key combos
  for (const step of TUTORIAL_STEPS) {
    const hJkl = buildPcTutorialHint(step.id, 'wasd_jkl');
    const hArrows = buildPcTutorialHint(step.id, 'arrows_zxc');
    const hMouse = buildPcTutorialHint(step.id, 'wasd_mouse');
    assert.ok(hJkl.length > 10);
    assert.notEqual(hJkl, hArrows);
    assert.notEqual(hArrows, hMouse);
    assert.equal(hJkl.includes('J/Space'), false);
    assert.equal(hArrows.includes('W+J'), false);
  }

  const hudAuto = buildTutorialHudState(session, 'auto', true, false, 'wasd_jkl');
  assert.ok(hudAuto !== null);
  assert.ok(hudAuto.controlHint.includes('Tự động'));

  // All 23 drills return valid dynamic hints for every PC preset and Mobile mode
  assert.equal(TRAINING_DRILLS.length, 23);
  for (const drill of TRAINING_DRILLS) {
    const pcHint = getDrillControlHint(drill, 'wasd_mouse', 'basic', false);
    const autoHint = getDrillControlHint(drill, 'wasd_jkl', 'auto', true);
    assert.ok(pcHint.startsWith('PC:'), `Expected PC prefix for ${drill.id}`);
    assert.ok(autoHint.startsWith('Tự động:'), `Expected Tự động prefix for ${drill.id}`);
    assert.equal(pcHint.includes('J/Space'), false);
    assert.equal(pcHint.includes('W+J'), false);
  }

  // Verify power_spike_max mentions >= 160 km/h
  const powerMax = TRAINING_DRILLS.find((d) => d.id === 'power_spike_max');
  assert.ok(powerMax);
  assert.ok(getDrillControlHint(powerMax, 'arrows_zxc', 'basic', false).includes('160 km/h'));
  assert.ok(getPcActionLabel('arrows_zxc', 'spike') === 'Z');
});
