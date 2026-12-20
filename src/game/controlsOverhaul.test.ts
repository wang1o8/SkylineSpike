import test from 'node:test';
import assert from 'node:assert/strict';
import { CONFIG } from './config';
import { LEFT_TEAM_CHARACTERS as LEFT_TEAM, RIGHT_TEAM_CHARACTERS as RIGHT_TEAM } from './characters';
import { createInitialRig } from './rig';
import {
  UNIVERSAL_BOOM_ZONE_MIN,
  UNIVERSAL_BOOM_ZONE_MAX,
  beginLandingRecovery,
  computeSpikeJumpVelocity,
  stepUniversalJumpCharge,
} from './jumpController';
import {
  matchesPcKeyboardAction,
  resolveBeginnerMode,
} from './pcControls';
import {
  BASIC_CONTROL_SLOTS,
  BASIC_PRESET_POSITIONS,
  TOUCH_BASIC_ACTION_SIZE_PX,
  TOUCH_BASIC_BLOCK_SIZE_PX,
  TOUCH_BASIC_RCV_SIZE_PX,
  TOUCH_BASIC_SLIDE_SIZE_PX,
  TOUCH_SWITCH_CHAR_SIZE_PX,
  createDefaultMobileControlSettings,
  sanitizeMobileControlSettings,
} from './mobileControls';
import { TeamAICoordinator } from './ai';
import { evaluateContactPointSpike } from './mechanics';
import { createBallEntity } from './physics';
import type { CharacterData, PlayerEntity } from './types';

function makePlayer(char: CharacterData, x: number, y: number = CONFIG.court.floorY): PlayerEntity {
  return {
    data: char,
    x,
    y,
    vx: 0,
    vy: 0,
    facing: char.team === 'left' ? 1 : -1,
    grounded: y >= CONFIG.court.floorY - 0.5,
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
    stamina: 100,
    maxStamina: 100,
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
  };
}

test('Universal Charge Jump: hold builds ratio, release in Gold Boom Zone triggers BOOM JUMP with higher velocity', () => {
  const spiker = makePlayer(LEFT_TEAM[0], 420, CONFIG.court.floorY);
  const baseJumpVel = computeSpikeJumpVelocity(spiker);

  // Start holding jump
  let res = stepUniversalJumpCharge(spiker, {
    chargeHeld: true,
    chargeJustPressed: true,
    chargeJustReleased: false,
    dt: 0.016,
  });
  assert.equal(res.charging, true);
  assert.equal(res.shouldLaunch, false);

  // Charge into Gold Boom Zone [0.72..0.96] (~0.36s additional hold)
  for (let i = 0; i < 22; i++) {
    res = stepUniversalJumpCharge(spiker, {
      chargeHeld: true,
      chargeJustPressed: false,
      chargeJustReleased: false,
      dt: 0.016,
    });
  }
  assert.equal(res.charging, true);
  assert.ok(
    res.ratio >= UNIVERSAL_BOOM_ZONE_MIN && res.ratio <= UNIVERSAL_BOOM_ZONE_MAX,
    `Expected charge ratio (${res.ratio}) inside Boom Zone [${UNIVERSAL_BOOM_ZONE_MIN}, ${UNIVERSAL_BOOM_ZONE_MAX}]`
  );
  assert.equal(res.inBoomZone, true);

  // Release inside Boom Zone -> BOOM JUMP!
  const launchRes = stepUniversalJumpCharge(spiker, {
    chargeHeld: false,
    chargeJustPressed: false,
    chargeJustReleased: true,
    dt: 0.016,
  });
  assert.equal(launchRes.shouldLaunch, true);
  assert.equal(launchRes.launchedBoomJump, true);
  assert.equal(spiker.jumpChargePeakBoom, true);

  const boomJumpVel = computeSpikeJumpVelocity(spiker);
  assert.ok(
    boomJumpVel < baseJumpVel * 1.05,
    `Expected Boom Jump velocity (${boomJumpVel}) to launch noticeably higher (more negative) than base (${baseJumpVel})`
  );

  // Landing resets charge state cleanly
  beginLandingRecovery(spiker, Math.abs(boomJumpVel));
  assert.equal(spiker.jumpChargeActive, false);
  assert.equal(spiker.jumpChargePeakBoom, false);
  assert.equal(spiker.jumpChargeRatio, 0);
});

test('Universal Charge Jump quick tap (<80ms) still launches smoothly without stalling', () => {
  const spiker = makePlayer(LEFT_TEAM[0], 420, CONFIG.court.floorY);
  stepUniversalJumpCharge(spiker, {
    chargeHeld: true,
    chargeJustPressed: true,
    chargeJustReleased: false,
    dt: 0.016,
  });
  const quickRelease = stepUniversalJumpCharge(spiker, {
    chargeHeld: false,
    chargeJustPressed: false,
    chargeJustReleased: true,
    dt: 0.016,
  });
  assert.equal(quickRelease.shouldLaunch, true);
  assert.equal(quickRelease.quickTapLaunch, true);
  assert.equal(quickRelease.launchedBoomJump, false);
});

test('PC bindings include Q/Tab character switch & Space jump, and Beginner Mode defaults ON for Mobile / OFF for PC', () => {
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'switchChar', 'KeyQ'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'switchChar', 'Tab'), true);
  assert.equal(matchesPcKeyboardAction('wasd_jkl', 'jump', 'Space'), true);
  assert.equal(matchesPcKeyboardAction('arrows_zxc', 'switchChar', 'KeyQ'), true);

  // Beginner Mode auto-resolution: Mobile = ON, PC = OFF (Pro), explicit toggle always wins
  assert.equal(resolveBeginnerMode(null, true), true);
  assert.equal(resolveBeginnerMode(undefined, true), true);
  assert.equal(resolveBeginnerMode(null, false), false);
  assert.equal(resolveBeginnerMode(false, true), false);
  assert.equal(resolveBeginnerMode(true, false), true);

  // Pro Mode (normal/hard) allows genuine low-late net clip risk, Beginner (easy) gently assists
  const spiker = makePlayer(LEFT_TEAM[0], CONFIG.court.netX - 95, CONFIG.court.floorY - 178);
  spiker.grounded = false;
  const lowBall = createBallEntity(spiker.x + 16, CONFIG.court.netTopY - 4);
  const proEval = evaluateContactPointSpike(spiker, lowBall, 'open', 'NORMAL', 0, 0, 'normal');
  const beginnerEval = evaluateContactPointSpike(spiker, lowBall, 'open', 'NORMAL', 0, 0, 'easy');
  assert.equal(proEval.allowNetError, true);
  assert.equal(beginnerEval.allowNetError, false);
});

test('Mobile Basic layout uses 4-button Thumb Arc (SPIKE/JUMP largest + RCV + SLIDE + BLOCK), removes 250ms sub_buttons, and mirrors cleanly', () => {
  assert.ok(BASIC_CONTROL_SLOTS.includes('action'));
  assert.ok(BASIC_CONTROL_SLOTS.includes('rcv'));
  assert.ok(BASIC_CONTROL_SLOTS.includes('slide'));
  assert.ok(BASIC_CONTROL_SLOTS.includes('block'));
  assert.ok(BASIC_CONTROL_SLOTS.includes('skill'));

  // SPIKE / JUMP is largest button in the right-hand thumb arc; Switch button is compact 46px
  assert.ok(TOUCH_BASIC_ACTION_SIZE_PX > TOUCH_BASIC_RCV_SIZE_PX);
  assert.ok(TOUCH_BASIC_RCV_SIZE_PX >= TOUCH_BASIC_SLIDE_SIZE_PX);
  assert.ok(TOUCH_BASIC_ACTION_SIZE_PX > TOUCH_BASIC_BLOCK_SIZE_PX);
  assert.ok(TOUCH_SWITCH_CHAR_SIZE_PX >= 44 && TOUCH_SWITCH_CHAR_SIZE_PX <= 48);

  // Check ergonomic arc geometry: BLOCK sits above SPIKE; RCV sits left of SPIKE; SLIDE sits inner-bottom
  const std = BASIC_PRESET_POSITIONS.standard_right;
  assert.ok(std.block.yPct < std.action.yPct - 15);
  assert.ok(std.rcv.xPct < std.action.xPct - 8);
  assert.ok(std.slide.xPct < std.rcv.xPct - 6);
  assert.ok(std.slide.yPct > std.rcv.yPct);

  // Left-handed mirrors symmetrically
  const lh = BASIC_PRESET_POSITIONS.left_handed;
  assert.equal(lh.action.xPct, 100 - std.action.xPct);
  assert.equal(lh.block.xPct, 100 - std.block.xPct);
  assert.equal(lh.rcv.xPct, 100 - std.rcv.xPct);
  assert.equal(lh.slide.xPct, 100 - std.slide.xPct);

  // Sanitizer strips legacy 250ms sub_buttons mode back to direct tap ('swipe')
  const def = createDefaultMobileControlSettings();
  const sanitized = sanitizeMobileControlSettings({ ...def, attackSelectMode: 'sub_buttons' });
  assert.equal(sanitized.attackSelectMode, 'swipe');
});

test('TeamAICoordinator.releasePlayerOverride cleanly hands off AI ownership on mid-rally character switch', () => {
  const ai = new TeamAICoordinator();
  const ws = makePlayer(LEFT_TEAM[0], 320, CONFIG.court.floorY);
  const mb = makePlayer(LEFT_TEAM[2], 510, CONFIG.court.floorY);
  const opp = makePlayer(RIGHT_TEAM[0], 820, CONFIG.court.floorY);
  assert.ok(ws && mb && opp);

  // Simulate MB holding an active AI blocker + reservation lock
  const internals = ai as unknown as {
    blockerIdByTeam: Record<string, string | null>;
    responderIdByTeam: Record<string, string | null>;
    reservationByTeam: Record<string, { playerId: string } | null>;
  };
  internals.blockerIdByTeam.left = mb.data.id;
  internals.responderIdByTeam.left = mb.data.id;
  internals.reservationByTeam.left = { playerId: mb.data.id };

  ai.releasePlayerOverride(mb.data.id);
  assert.equal(internals.blockerIdByTeam.left, null);
  assert.equal(internals.responderIdByTeam.left, null);
  assert.equal(internals.reservationByTeam.left, null);
});
