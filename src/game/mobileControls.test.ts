import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUTO_CONTROL_SLOTS,
  BASIC_CONTROL_SLOTS,
  DETAILED_CONTROL_SLOTS,
  MOBILE_CONTROL_BOUNDS,
  MOBILE_CONTROL_SLOTS,
  applyHandednessSwitch,
  applyMobilePreset,
  applyModePreset,
  clampMobileButtonPos,
  createDefaultMobileControlSettings,
  getModeProfiles,
  resolveJoystickVector,
  resolveMobileVfxPreset,
  sanitizeMobileControlSettings,
  switchTouchControlMode,
} from './mobileControls';
import { createDefaultSaveData, parseAndMigrateSave } from './progression';

test('Mobile presets keep all controls in safe viewport bounds with no button collisions', () => {
  const base = createDefaultMobileControlSettings();
  const presets = ['standard_right', 'left_handed', 'compact_pro'] as const;

  for (const presetId of presets) {
    const cfg = applyMobilePreset(base, presetId);
    for (const slot of MOBILE_CONTROL_SLOTS) {
      const p = cfg.positions[slot];
      assert.ok(
        p.xPct >= MOBILE_CONTROL_BOUNDS.minX && p.xPct <= MOBILE_CONTROL_BOUNDS.maxX,
        `${presetId}.${slot} xPct out of bounds: ${p.xPct}`
      );
      assert.ok(
        p.yPct >= MOBILE_CONTROL_BOUNDS.minY && p.yPct <= MOBILE_CONTROL_BOUNDS.maxY,
        `${presetId}.${slot} yPct out of safe zone below top HUD: ${p.yPct}`
      );
    }

    // Verify pairwise separation across all 6 controls (no overlapping buttons)
    for (let i = 0; i < MOBILE_CONTROL_SLOTS.length; i++) {
      for (let j = i + 1; j < MOBILE_CONTROL_SLOTS.length; j++) {
        const a = cfg.positions[MOBILE_CONTROL_SLOTS[i]];
        const b = cfg.positions[MOBILE_CONTROL_SLOTS[j]];
        const dist = Math.hypot(a.xPct - b.xPct, a.yPct - b.yPct);
        assert.ok(
          dist >= 10,
          `${presetId} controls ${MOBILE_CONTROL_SLOTS[i]} & ${MOBILE_CONTROL_SLOTS[j]} too close (${dist.toFixed(1)}%)`
        );
      }
    }
  }
});

test('Handedness switch mirrors layout cleanly between right-handed and left-handed', () => {
  const right = createDefaultMobileControlSettings();
  assert.equal(right.handedness, 'right');
  assert.ok(right.positions.joystick.xPct < 30);
  assert.ok(right.positions.primary.xPct > 70);

  const left = applyHandednessSwitch(right, 'left');
  assert.equal(left.handedness, 'left');
  assert.equal(left.preset, 'left_handed');
  assert.ok(left.positions.joystick.xPct > 70);
  assert.ok(left.positions.primary.xPct < 30);

  const backToRight = applyHandednessSwitch(left, 'right');
  assert.equal(backToRight.handedness, 'right');
  assert.equal(backToRight.positions.joystick.xPct, right.positions.joystick.xPct);
  assert.equal(backToRight.positions.primary.xPct, right.positions.primary.xPct);
});

test('Virtual analog joystick applies deadzone, radius clamping, and 4-way aim resolution', () => {
  // Inside deadzone -> zero axis
  const dead = resolveJoystickVector(3, -2, 40, 1.0);
  assert.equal(dead.axisX, 0);
  assert.equal(dead.axisY, 0);
  assert.equal(dead.left, false);
  assert.equal(dead.right, false);
  assert.equal(dead.up, false);
  assert.equal(dead.down, false);

  // Floating joystick 8% deadzone triggers analog movement cleanly beyond 8%
  const floatingDead = resolveJoystickVector(4, 0, 71.5, 1.0, MOBILE_CONTROL_BOUNDS.floatingJoystickDeadzone);
  assert.equal(floatingDead.axisX, 0);
  const floatingActive = resolveJoystickVector(14, 0, 71.5, 1.0, MOBILE_CONTROL_BOUNDS.floatingJoystickDeadzone);
  assert.ok(floatingActive.axisX > 0.1, `Expected analog axisX > 0.1, got ${floatingActive.axisX}`);

  // Far right -> clamped knob & right aim
  const rightVec = resolveJoystickVector(120, 0, 40, 1.0);
  assert.ok(Math.abs(rightVec.knobX - 40) < 0.01);
  assert.equal(rightVec.right, true);
  assert.equal(rightVec.left, false);
  assert.ok(rightVec.axisX > 0.9);

  // Up-left diagonal -> up + left both active for directional spike/serve aiming
  const upLeft = resolveJoystickVector(-32, -32, 40, 1.15);
  assert.equal(upLeft.left, true);
  assert.equal(upLeft.up, true);
  assert.equal(upLeft.right, false);
  assert.equal(upLeft.down, false);
});

test('Basic, Detailed, and Auto presets keep all buttons outside central 50% width with no collisions', () => {
  const base = createDefaultMobileControlSettings();
  assert.equal(base.controlMode, 'basic');
  const baseProfiles = getModeProfiles(base);
  const presets = ['standard_right', 'left_handed', 'compact_pro'] as const;

  const assertSafePositions = <K extends string>(
    label: string,
    slots: readonly K[],
    positions: Record<K, { xPct: number; yPct: number }>
  ) => {
    for (const slot of slots) {
      const pos = positions[slot];
      assert.ok(
        pos.xPct <= 25 || pos.xPct >= 75,
        `${label}.${slot} intrudes into central 50% width: xPct=${pos.xPct}`
      );
    }

    for (let i = 0; i < slots.length; i++) {
      for (let j = i + 1; j < slots.length; j++) {
        const a = positions[slots[i]];
        const b = positions[slots[j]];
        const dist = Math.hypot(a.xPct - b.xPct, a.yPct - b.yPct);
        assert.ok(
          dist >= 10,
          `${label} slots ${slots[i]} & ${slots[j]} overlap (${dist.toFixed(1)}%)`
        );
      }
    }
  };

  assert.equal(DETAILED_CONTROL_SLOTS.length, 7, 'Detailed mode must have joystick + 5 action buttons + optional jump');
  assert.equal(AUTO_CONTROL_SLOTS.length, 6, 'Auto mode must have slide, short_spike, rcv, long_spike, optional jump, skill');

  for (const presetId of presets) {
    const basicProfile = applyModePreset('basic', baseProfiles.basic, presetId);
    assertSafePositions(`basic.${presetId}`, BASIC_CONTROL_SLOTS, basicProfile.positions);

    const detailedProfile = applyModePreset('detailed', baseProfiles.detailed, presetId);
    assertSafePositions(`detailed.${presetId}`, DETAILED_CONTROL_SLOTS, detailedProfile.positions);

    const autoProfile = applyModePreset('auto', baseProfiles.auto, presetId);
    assertSafePositions(`auto.${presetId}`, AUTO_CONTROL_SLOTS, autoProfile.positions);
  }
});

test('Switching between Basic, Detailed, and Auto touch modes preserves independent saved layouts', () => {
  const base = createDefaultMobileControlSettings();
  const profiles = getModeProfiles(base);

  // Customize Basic mode position & sliders
  const customBasic = sanitizeMobileControlSettings({
    ...base,
    controlMode: 'basic',
    modeProfiles: {
      ...profiles,
      basic: {
        ...profiles.basic,
        preset: 'custom',
        buttonScale: 1.18,
        positions: {
          ...profiles.basic.positions,
          action: { xPct: 86.5, yPct: 77.5 },
        },
      },
    },
  });

  // Switch to Detailed and customize Detailed independently
  const inDetailed = switchTouchControlMode(customBasic, 'detailed');
  const detailedProfiles = getModeProfiles(inDetailed);
  const customDetailed = sanitizeMobileControlSettings({
    ...inDetailed,
    modeProfiles: {
      ...detailedProfiles,
      detailed: {
        ...detailedProfiles.detailed,
        preset: 'left_handed',
        handedness: 'left',
        buttonScale: 0.92,
      },
    },
  });

  // Switch to Auto mode
  const inAuto = switchTouchControlMode(customDetailed, 'auto');
  assert.equal(inAuto.controlMode, 'auto');

  // Switch back to Basic -> Basic customizations must remain completely intact!
  const backToBasic = switchTouchControlMode(inAuto, 'basic');
  const finalProfiles = getModeProfiles(backToBasic);
  assert.equal(backToBasic.controlMode, 'basic');
  assert.equal(finalProfiles.basic.preset, 'custom');
  assert.equal(finalProfiles.basic.buttonScale, 1.18);
  assert.equal(finalProfiles.basic.positions.action.xPct, 86.5);
  assert.equal(finalProfiles.detailed.preset, 'left_handed');
  assert.equal(finalProfiles.detailed.handedness, 'left');
  assert.equal(finalProfiles.detailed.buttonScale, 0.92);
});

test('Mobile settings sanitize extreme/corrupt values and persist cleanly through SaveData', () => {
  const sanitized = sanitizeMobileControlSettings({
    preset: 'custom',
    handedness: 'right',
    opacity: 99,
    buttonScale: 0.1,
    joystickSize: 5,
    positions: {
      joystick: { xPct: -50, yPct: 2 },
      primary: { xPct: 140, yPct: 120 },
    },
    assist: {
      contactLeniencyBonusPx: 50,
      assistedMovement: true,
      autoPositioning: true,
      joystickSensitivity: 4.5,
    },
  });

  assert.equal(sanitized.opacity, MOBILE_CONTROL_BOUNDS.maxOpacity);
  assert.equal(sanitized.buttonScale, MOBILE_CONTROL_BOUNDS.minScale);
  assert.equal(sanitized.joystickSize, MOBILE_CONTROL_BOUNDS.maxScale);
  assert.equal(sanitized.positions.joystick.xPct, MOBILE_CONTROL_BOUNDS.minX);
  assert.equal(sanitized.positions.joystick.yPct, MOBILE_CONTROL_BOUNDS.minY);
  assert.equal(sanitized.positions.primary.xPct, MOBILE_CONTROL_BOUNDS.maxX);
  assert.equal(sanitized.positions.primary.yPct, MOBILE_CONTROL_BOUNDS.maxY);
  assert.equal(sanitized.assist.contactLeniencyBonusPx, MOBILE_CONTROL_BOUNDS.maxContactBonusPx);
  assert.equal(sanitized.assist.joystickSensitivity, MOBILE_CONTROL_BOUNDS.maxSensitivity);

  // Round-trip save persistence & legacy save without mobileControls
  const save = createDefaultSaveData();
  save.settings.mobileControls = {
    ...sanitized,
    positions: {
      ...sanitized.positions,
      primary: clampMobileButtonPos({ xPct: 82.5, yPct: 74.5 }),
    },
  };
  const reloaded = parseAndMigrateSave(JSON.stringify(save));
  assert.equal(reloaded.recoveredFromCorruption, false);
  assert.equal(reloaded.data.settings.mobileControls.positions.primary.xPct, 82.5);
  assert.equal(reloaded.data.settings.mobileControls.assist.autoPositioning, true);

  // Legacy V1 save missing mobileControls migrates cleanly to defaults
  const legacyRaw = JSON.stringify({
    version: 1,
    settings: { muted: true, volume: 0.5, defaultDifficulty: 'hard', touchControlsMode: 'on' },
  });
  const migrated = parseAndMigrateSave(legacyRaw);
  assert.equal(migrated.data.settings.touchControlsMode, 'on');
  assert.equal(migrated.data.settings.mobileControls.preset, 'standard_right');
});

test('Mobile performance mode resolves appropriate VFX quality presets', () => {
  assert.equal(resolveMobileVfxPreset('battery', false), 'low');
  assert.equal(resolveMobileVfxPreset('battery', true), 'low');
  assert.equal(resolveMobileVfxPreset('auto', true), 'medium');
  assert.equal(resolveMobileVfxPreset('auto', false), 'high');
  assert.equal(resolveMobileVfxPreset('balanced', true), 'high');
});
