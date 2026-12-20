// Pure domain logic for Mobile Touch Controls:
// 3 direct control modes ('basic' | 'detailed' | 'auto', default 'basic'),
// independent per-mode layout profiles, fixed top-left SKILL slot,
// presets, safe bounds clamping, handedness mirroring, and settings sanitization.

import type {
  AutoControlSlotId,
  BasicControlSlotId,
  DetailedControlSlotId,
  MobileControlButtonPos,
  MobileControlPresetId,
  MobileControlSettings,
  MobileControlSlotId,
  MobileInputAssistSettings,
  MobileModeLayoutProfile,
  MobilePerformanceMode,
  TouchAttackSelectMode,
  TouchControlMode,
  TouchJumpPlacement,
  TouchMovementStyle,
  TouchSwipeDirection,
  VfxQualityPreset,
} from './types';

// === TOUCH CONTROL CONFIGURATION CONSTANTS (THRESHOLDS, SIZES & HIT AREAS) ===

/** Minimum finger drag distance (px) from button center to select a 4-way swipe direction (< 14px = normal tap / cancel). */
export const TOUCH_SWIPE_MIN_DISTANCE_PX = 14;

/** Radius (px) of the translucent directional indicator ring around a swiped action button. */
export const TOUCH_SWIPE_RING_RADIUS_PX = 58;

/** Hold duration (ms) before 4 radial sub-buttons appear around an action button in 'sub_buttons' mode. */
export const TOUCH_SUB_BUTTONS_HOLD_DELAY_MS = 250;

/** Hit area multiplier relative to visual button dimensions (1.12 keeps >= 48px hit area without neighbor overlap). */
export const TOUCH_HIT_AREA_SCALE = 1.12;

/** Visual dimensions (px at scale 1.0) for each ◀ LEFT / ▶ RIGHT square movement button and 6px gap between them. */
export const TOUCH_MOVE_BTN_WIDTH_PX = 60;
export const TOUCH_MOVE_BTN_HEIGHT_PX = 60;
export const TOUCH_MOVE_BTN_GAP_PX = 6;

/** Visual dimensions (px at scale 1.0) for the horizontal virtual joystick option. */
export const TOUCH_JOYSTICK_SIZE_PX = 104;
export const TOUCH_JOYSTICK_KNOB_PX = 42;

/** Visual dimensions (px at scale 1.0) for the alternative horizontal movement slider track & thumb. */
export const TOUCH_SLIDER_WIDTH_PX = 148;
export const TOUCH_SLIDER_HEIGHT_PX = 54;
export const TOUCH_SLIDER_THUMB_PX = 42;
export const TOUCH_SLIDER_DEADZONE = 0.08;

/** Visual diameters (px at scale 1.0) for Basic mode's ergonomic 4-button right-hand Thumb Arc (SPIKE/JUMP largest + RCV/FEINT + SLIDE + BLOCK). */
export const TOUCH_BASIC_ACTION_SIZE_PX = 72;
export const TOUCH_BASIC_RCV_SIZE_PX = 62;
export const TOUCH_BASIC_SLIDE_SIZE_PX = 58;
export const TOUCH_BASIC_BLOCK_SIZE_PX = 58;
export const TOUCH_BASIC_SKILL_SIZE_PX = 50;
export const TOUCH_BASIC_JUMP_SIZE_PX = 54;
export const TOUCH_SWITCH_CHAR_SIZE_PX = 46;

/** Visual diameters (px at scale 1.0) for Detailed mode buttons. */
export const TOUCH_DETAILED_SPIKE_SIZE_PX = 62;
export const TOUCH_DETAILED_RCV_SIZE_PX = 58;
export const TOUCH_DETAILED_SLIDE_SIZE_PX = 56;
export const TOUCH_DETAILED_BLOCK_SIZE_PX = 56;
export const TOUCH_DETAILED_SKILL_SIZE_PX = 48;

/** Visual diameters (px at scale 1.0) for Auto mode buttons. */
export const TOUCH_AUTO_BTN_SIZE_PX = 62;
export const TOUCH_AUTO_SKILL_SIZE_PX = 48;

/** LocalStorage key for the 3-step quick touch controls onboarding overlay. */
export const TOUCH_ONBOARDING_STORAGE_KEY = 'spike_girls_touch_onboarding_seen_v2';

export const MOBILE_CONTROL_SLOTS: readonly MobileControlSlotId[] = [
  'joystick',
  'primary',
  'jump',
  'secondary',
  'block',
  'skill',
];

export const BASIC_CONTROL_SLOTS: readonly BasicControlSlotId[] = [
  'joystick',
  'action',
  'rcv',
  'slide',
  'block',
  'jump',
  'skill',
];

export const DETAILED_CONTROL_SLOTS: readonly DetailedControlSlotId[] = [
  'joystick',
  'spike',
  'rcv',
  'slide',
  'block',
  'jump',
  'skill',
];

export const AUTO_CONTROL_SLOTS: readonly AutoControlSlotId[] = [
  'slide',
  'short_spike',
  'rcv',
  'long_spike',
  'jump',
  'skill',
];

export const MOBILE_CONTROL_BOUNDS = {
  minX: 5,
  maxX: 95,
  minY: 20, // Keep clear of top broadcast HUD
  maxY: 93, // Allows placing ◀ ▶ and action buttons right along the bottom edge below the court floor
  minOpacity: 0.35,
  maxOpacity: 1.0,
  minScale: 0.75,
  maxScale: 1.35,
  minSensitivity: 0.65,
  maxSensitivity: 1.5,
  maxContactBonusPx: 8,
  joystickDeadzone: 0.18, // Legacy default for unit test compatibility
  floatingJoystickDeadzone: 0.08,
} as const;

export const MOBILE_PRESET_POSITIONS: Record<
  Exclude<MobileControlPresetId, 'custom'>,
  Record<MobileControlSlotId, MobileControlButtonPos>
> = {
  standard_right: {
    joystick: { xPct: 12, yPct: 86 },
    primary: { xPct: 95, yPct: 86 },
    jump: { xPct: 85, yPct: 86 },
    secondary: { xPct: 75, yPct: 86 },
    block: { xPct: 95, yPct: 62 },
    skill: { xPct: 8, yPct: 24 },
  },
  left_handed: {
    joystick: { xPct: 88, yPct: 86 },
    primary: { xPct: 5, yPct: 86 },
    jump: { xPct: 15, yPct: 86 },
    secondary: { xPct: 25, yPct: 86 },
    block: { xPct: 5, yPct: 62 },
    skill: { xPct: 92, yPct: 24 },
  },
  compact_pro: {
    joystick: { xPct: 11, yPct: 87 },
    primary: { xPct: 95, yPct: 87 },
    jump: { xPct: 85, yPct: 87 },
    secondary: { xPct: 75, yPct: 87 },
    block: { xPct: 95, yPct: 63 },
    skill: { xPct: 8, yPct: 24 },
  },
};

/**
 * Mode "Basic" presets (Ergonomic 4-Button Right-Hand Thumb Arc — The Spike Cross layout):
 * - SPIKE / JUMP (largest 72px, bottom-right): hold to charge jump -> release to takeoff -> tap in air to spike
 * - RCV / FEINT (62px, left of Spike): hold on ground = Receive Stance, tap Touch 2 = Set, tap in air = Feint
 * - SLIDE (58px, inner-bottom): 1-tap directional diving rescue
 * - BLOCK (58px, above Spike): highlights brightly when ball is on opponent side
 * Plus optional separate JUMP slot and top-left SKILL (+ 46px Switch Character button beside SKILL).
 */
export const BASIC_PRESET_POSITIONS: Record<
  Exclude<MobileControlPresetId, 'custom'>,
  Record<BasicControlSlotId, MobileControlButtonPos>
> = {
  standard_right: {
    joystick: { xPct: 12, yPct: 86 },
    slide: { xPct: 75, yPct: 88 },
    rcv: { xPct: 84, yPct: 79 },
    action: { xPct: 93, yPct: 84 },
    block: { xPct: 92, yPct: 60 },
    jump: { xPct: 80, yPct: 60 },
    skill: { xPct: 8, yPct: 24 },
  },
  left_handed: {
    joystick: { xPct: 88, yPct: 86 },
    slide: { xPct: 25, yPct: 88 },
    rcv: { xPct: 16, yPct: 79 },
    action: { xPct: 7, yPct: 84 },
    block: { xPct: 8, yPct: 60 },
    jump: { xPct: 20, yPct: 60 },
    skill: { xPct: 92, yPct: 24 },
  },
  compact_pro: {
    joystick: { xPct: 11, yPct: 87 },
    slide: { xPct: 75, yPct: 89 },
    rcv: { xPct: 84, yPct: 80 },
    action: { xPct: 93, yPct: 85 },
    block: { xPct: 92, yPct: 62 },
    jump: { xPct: 80, yPct: 62 },
    skill: { xPct: 8, yPct: 24 },
  },
};

/**
 * Mode "Detailed" presets (◀ ▶ movement pad + 3 bottom-row buttons SLIDE/RCV/SPIKE + BLOCK & optional JUMP on upper row + top-left SKILL).
 */
export const DETAILED_PRESET_POSITIONS: Record<
  Exclude<MobileControlPresetId, 'custom'>,
  Record<DetailedControlSlotId, MobileControlButtonPos>
> = {
  standard_right: {
    joystick: { xPct: 12, yPct: 86 },
    slide: { xPct: 75, yPct: 86 },
    rcv: { xPct: 85, yPct: 86 },
    spike: { xPct: 95, yPct: 86 },
    block: { xPct: 92, yPct: 62 },
    jump: { xPct: 79, yPct: 62 },
    skill: { xPct: 8, yPct: 24 },
  },
  left_handed: {
    joystick: { xPct: 88, yPct: 86 },
    slide: { xPct: 25, yPct: 86 },
    rcv: { xPct: 15, yPct: 86 },
    spike: { xPct: 5, yPct: 86 },
    block: { xPct: 8, yPct: 62 },
    jump: { xPct: 21, yPct: 62 },
    skill: { xPct: 92, yPct: 24 },
  },
  compact_pro: {
    joystick: { xPct: 11, yPct: 87 },
    slide: { xPct: 75, yPct: 87 },
    rcv: { xPct: 85, yPct: 87 },
    spike: { xPct: 95, yPct: 87 },
    block: { xPct: 92, yPct: 63 },
    jump: { xPct: 79, yPct: 63 },
    skill: { xPct: 8, yPct: 24 },
  },
};

/**
 * Mode "Auto" presets: auto horizontal intercept + split left/right horizontal button pairs
 * (SLIDE & SHORT on left thumb; RCV & DEEP on right thumb; optional JUMP above right cluster; SKILL fixed top-left).
 */
export const AUTO_PRESET_POSITIONS: Record<
  Exclude<MobileControlPresetId, 'custom'>,
  Record<AutoControlSlotId, MobileControlButtonPos>
> = {
  standard_right: {
    slide: { xPct: 8, yPct: 86 },
    short_spike: { xPct: 20, yPct: 86 },
    rcv: { xPct: 80, yPct: 86 },
    long_spike: { xPct: 92, yPct: 86 },
    jump: { xPct: 92, yPct: 62 },
    skill: { xPct: 8, yPct: 24 },
  },
  left_handed: {
    slide: { xPct: 92, yPct: 86 },
    short_spike: { xPct: 80, yPct: 86 },
    rcv: { xPct: 20, yPct: 86 },
    long_spike: { xPct: 8, yPct: 86 },
    jump: { xPct: 8, yPct: 62 },
    skill: { xPct: 92, yPct: 24 },
  },
  compact_pro: {
    slide: { xPct: 7, yPct: 87 },
    short_spike: { xPct: 19, yPct: 87 },
    rcv: { xPct: 81, yPct: 87 },
    long_spike: { xPct: 93, yPct: 87 },
    jump: { xPct: 93, yPct: 63 },
    skill: { xPct: 8, yPct: 24 },
  },
};

export const MOBILE_PRESET_LABELS: Record<MobileControlPresetId, string> = {
  standard_right: 'Chuẩn',
  left_handed: 'Tay trái',
  compact_pro: 'Gọn Pro',
  custom: 'Tùy chỉnh',
};

export const TOUCH_MODE_LABELS: Record<TouchControlMode, string> = {
  basic: 'Cơ bản (Basic)',
  detailed: 'Chi tiết (Detailed)',
  auto: 'Tự động (Auto)',
};

export const TOUCH_MOVEMENT_STYLE_LABELS: Record<TouchMovementStyle, string> = {
  buttons: '2-Button (◀ LEFT | ▶ RIGHT)',
  joystick: 'Joystick (Cần điều khiển)',
  slider: 'Slider (Thanh trượt)',
};

export const TOUCH_ATTACK_SELECT_LABELS: Record<TouchAttackSelectMode, string> = {
  swipe: 'Nhấn trực tiếp',
  sub_buttons: 'Nút phụ mở rộng',
};

export const MOBILE_SLOT_LABELS: Record<MobileControlSlotId, string> = {
  joystick: 'Di chuyển ◀ ▶',
  primary: 'Đập / Nhảy',
  jump: 'Nhảy',
  secondary: 'Đỡ / Chuyền',
  block: 'Chắn bóng',
  skill: 'Kỹ năng',
};

export type SwipeLabelContext = 'serve' | 'spike' | 'set' | 'dig';

export const CONTEXTUAL_SWIPE_LABELS: Record<
  SwipeLabelContext,
  Record<TouchSwipeDirection, string>
> = {
  spike: {
    up: 'POWER',
    down: 'FEINT',
    left: 'CROSS',
    right: 'LINE',
  },
  set: {
    up: 'HIGH',
    down: 'LOW',
    left: 'BACK',
    right: 'QUICK',
  },
  serve: {
    up: 'JUMP',
    down: 'FLOAT',
    left: 'TOPSPIN',
    right: 'POWER',
  },
  dig: {
    up: 'HIGH DIG',
    down: 'DIVE',
    left: 'SLIDE L',
    right: 'SLIDE R',
  },
};

export function getContextualSwipeLabels(
  context: SwipeLabelContext
): Record<TouchSwipeDirection, string> {
  return CONTEXTUAL_SWIPE_LABELS[context];
}

export function resolveActionSwipeDirection(
  dx: number,
  dy: number,
  minDistancePx: number = TOUCH_SWIPE_MIN_DISTANCE_PX
): TouchSwipeDirection | null {
  const dist = Math.hypot(dx, dy);
  if (!Number.isFinite(dist) || dist < minDistancePx) {
    return null;
  }
  if (Math.abs(dy) >= Math.abs(dx)) {
    return dy < 0 ? 'up' : 'down';
  }
  return dx < 0 ? 'left' : 'right';
}

export function resolveHorizontalSliderAxis(
  dx: number,
  maxTravelPx: number,
  sensitivity: number = 1.0,
  deadzone: number = TOUCH_SLIDER_DEADZONE
): {
  knobX: number;
  axisX: number;
  speedRatio: number;
  dir: -1 | 0 | 1;
} {
  const safeMax = Math.max(16, maxTravelPx);
  const clampedDx = Math.max(-safeMax, Math.min(safeMax, dx));
  const rawNorm = Math.abs(clampedDx) / safeMax;
  const sens = clampNum(
    sensitivity,
    MOBILE_CONTROL_BOUNDS.minSensitivity,
    MOBILE_CONTROL_BOUNDS.maxSensitivity,
    1.0
  );
  const dz = clampNum(deadzone, 0.02, 0.35, TOUCH_SLIDER_DEADZONE);

  if (rawNorm < dz) {
    return {
      knobX: clampedDx,
      axisX: 0,
      speedRatio: 0,
      dir: 0,
    };
  }

  const speedRatio = Math.min(1, ((rawNorm - dz) / (1 - dz)) * sens);
  const sign: -1 | 1 = clampedDx < 0 ? -1 : 1;
  return {
    knobX: clampedDx,
    axisX: sign * speedRatio,
    speedRatio,
    dir: sign,
  };
}

export function clampNum(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.max(min, Math.min(max, val));
}

export function clampMobileButtonPos(pos: MobileControlButtonPos): MobileControlButtonPos {
  return {
    xPct:
      Math.round(clampNum(pos.xPct, MOBILE_CONTROL_BOUNDS.minX, MOBILE_CONTROL_BOUNDS.maxX, 50) * 10) /
      10,
    yPct:
      Math.round(clampNum(pos.yPct, MOBILE_CONTROL_BOUNDS.minY, MOBILE_CONTROL_BOUNDS.maxY, 86) * 10) /
      10,
  };
}

export function clonePresetPositions(
  preset: Exclude<MobileControlPresetId, 'custom'>
): Record<MobileControlSlotId, MobileControlButtonPos> {
  const src = MOBILE_PRESET_POSITIONS[preset];
  return {
    joystick: { ...src.joystick },
    primary: { ...src.primary },
    jump: { ...src.jump },
    secondary: { ...src.secondary },
    block: { ...src.block },
    skill: { ...src.skill },
  };
}

export function cloneBasicPositions(
  preset: Exclude<MobileControlPresetId, 'custom'>
): Record<BasicControlSlotId, MobileControlButtonPos> {
  const src = BASIC_PRESET_POSITIONS[preset];
  return {
    joystick: { ...src.joystick },
    action: { ...src.action },
    rcv: { ...src.rcv },
    slide: { ...src.slide },
    block: { ...src.block },
    jump: { ...src.jump },
    skill: { ...src.skill },
  };
}

export function cloneDetailedPositions(
  preset: Exclude<MobileControlPresetId, 'custom'>
): Record<DetailedControlSlotId, MobileControlButtonPos> {
  const src = DETAILED_PRESET_POSITIONS[preset];
  return {
    joystick: { ...src.joystick },
    spike: { ...src.spike },
    rcv: { ...src.rcv },
    slide: { ...src.slide },
    block: { ...src.block },
    jump: { ...src.jump },
    skill: { ...src.skill },
  };
}

export function cloneAutoPositions(
  preset: Exclude<MobileControlPresetId, 'custom'>
): Record<AutoControlSlotId, MobileControlButtonPos> {
  const src = AUTO_PRESET_POSITIONS[preset];
  return {
    slide: { ...src.slide },
    short_spike: { ...src.short_spike },
    rcv: { ...src.rcv },
    long_spike: { ...src.long_spike },
    jump: { ...src.jump },
    skill: { ...src.skill },
  };
}

export function mirrorRecordHorizontally<TSlot extends string>(
  positions: Record<TSlot, MobileControlButtonPos>,
  slots: readonly TSlot[]
): Record<TSlot, MobileControlButtonPos> {
  const out = {} as Record<TSlot, MobileControlButtonPos>;
  for (const slot of slots) {
    out[slot] = clampMobileButtonPos({
      xPct: 100 - positions[slot].xPct,
      yPct: positions[slot].yPct,
    });
  }
  return out;
}

export function mirrorPositionsHorizontally(
  positions: Record<MobileControlSlotId, MobileControlButtonPos>
): Record<MobileControlSlotId, MobileControlButtonPos> {
  return mirrorRecordHorizontally(positions, MOBILE_CONTROL_SLOTS);
}

export function createDefaultBasicProfile(
  preset: Exclude<MobileControlPresetId, 'custom'> = 'standard_right'
): MobileModeLayoutProfile<BasicControlSlotId> {
  return {
    preset,
    handedness: preset === 'left_handed' ? 'left' : 'right',
    opacity: 0.8,
    buttonScale: preset === 'compact_pro' ? 0.9 : 1.0,
    joystickSize: preset === 'compact_pro' ? 0.92 : 1.0,
    positions: cloneBasicPositions(preset),
  };
}

export function createDefaultDetailedProfile(
  preset: Exclude<MobileControlPresetId, 'custom'> = 'standard_right'
): MobileModeLayoutProfile<DetailedControlSlotId> {
  return {
    preset,
    handedness: preset === 'left_handed' ? 'left' : 'right',
    opacity: 0.8,
    buttonScale: preset === 'compact_pro' ? 0.9 : 1.0,
    joystickSize: preset === 'compact_pro' ? 0.92 : 1.0,
    positions: cloneDetailedPositions(preset),
  };
}

export function createDefaultAutoProfile(
  preset: Exclude<MobileControlPresetId, 'custom'> = 'standard_right'
): MobileModeLayoutProfile<AutoControlSlotId> {
  return {
    preset,
    handedness: preset === 'left_handed' ? 'left' : 'right',
    opacity: 0.8,
    buttonScale: preset === 'compact_pro' ? 0.9 : 1.0,
    joystickSize: preset === 'compact_pro' ? 0.92 : 1.0,
    positions: cloneAutoPositions(preset),
  };
}

export function createDefaultMobileAssist(): MobileInputAssistSettings {
  return {
    contactLeniencyBonusPx: 4,
    assistedMovement: true,
    autoPositioning: false,
    joystickSensitivity: 1.0,
  };
}

export function createDefaultMobileControlSettings(): MobileControlSettings {
  return {
    controlMode: 'basic',
    movementStyle: 'buttons',
    jumpPlacement: 'right',
    attackSelectMode: 'swipe',
    showBasicJumpButton: false,
    onboardingDismissed: false,
    preset: 'standard_right',
    handedness: 'right',
    opacity: 0.8,
    buttonScale: 1.0,
    joystickSize: 1.0,
    hapticFeedback: true,
    mobilePerformanceMode: 'auto',
    positions: clonePresetPositions('standard_right'),
    modeProfiles: {
      basic: createDefaultBasicProfile('standard_right'),
      detailed: createDefaultDetailedProfile('standard_right'),
      auto: createDefaultAutoProfile('standard_right'),
    },
    assist: createDefaultMobileAssist(),
  };
}

export function resetMobileLayoutToDefault(current: MobileControlSettings): MobileControlSettings {
  const targetPreset: Exclude<MobileControlPresetId, 'custom'> =
    current.handedness === 'left' ? 'left_handed' : 'standard_right';
  const nextProfiles = {
    basic: createDefaultBasicProfile(targetPreset),
    detailed: createDefaultDetailedProfile(targetPreset),
    auto: createDefaultAutoProfile(targetPreset),
  };
  return syncTopLevelFromActiveMode({
    ...current,
    preset: targetPreset,
    opacity: 0.8,
    buttonScale: 1.0,
    joystickSize: 1.0,
    positions: clonePresetPositions(targetPreset),
    modeProfiles: nextProfiles,
  });
}

export function getModeProfiles(settings: MobileControlSettings): {
  basic: MobileModeLayoutProfile<BasicControlSlotId>;
  detailed: MobileModeLayoutProfile<DetailedControlSlotId>;
  auto: MobileModeLayoutProfile<AutoControlSlotId>;
} {
  return {
    basic: settings.modeProfiles?.basic ?? createDefaultBasicProfile('standard_right'),
    detailed: settings.modeProfiles?.detailed ?? createDefaultDetailedProfile('standard_right'),
    auto: settings.modeProfiles?.auto ?? createDefaultAutoProfile('standard_right'),
  };
}

export function getActiveTouchControlMode(settings: MobileControlSettings): TouchControlMode {
  if (settings.controlMode === 'detailed') return 'detailed';
  if (settings.controlMode === 'auto') return 'auto';
  return 'basic';
}

export function getActiveModeProfile(
  settings: MobileControlSettings
):
  | MobileModeLayoutProfile<BasicControlSlotId>
  | MobileModeLayoutProfile<DetailedControlSlotId>
  | MobileModeLayoutProfile<AutoControlSlotId> {
  const profiles = getModeProfiles(settings);
  const mode = getActiveTouchControlMode(settings);
  if (mode === 'detailed') return profiles.detailed;
  if (mode === 'auto') return profiles.auto;
  return profiles.basic;
}

/**
 * Syncs top-level legacy MobileControlSettings fields from the currently active mode profile
 * without touching the inactive modes' saved layouts.
 */
export function syncTopLevelFromActiveMode(settings: MobileControlSettings): MobileControlSettings {
  const mode = getActiveTouchControlMode(settings);
  const profiles = getModeProfiles(settings);
  const active =
    mode === 'detailed' ? profiles.detailed : mode === 'auto' ? profiles.auto : profiles.basic;
  const legacyPositions: Record<MobileControlSlotId, MobileControlButtonPos> =
    mode === 'detailed'
      ? {
          joystick: { ...profiles.detailed.positions.joystick },
          primary: { ...profiles.detailed.positions.spike },
          jump: { ...profiles.detailed.positions.rcv },
          secondary: { ...profiles.detailed.positions.slide },
          block: { ...profiles.detailed.positions.block },
          skill: { ...profiles.detailed.positions.skill },
        }
      : mode === 'auto'
        ? {
            joystick: { ...profiles.auto.positions.slide },
            primary: { ...profiles.auto.positions.long_spike },
            jump: { ...profiles.auto.positions.short_spike },
            secondary: { ...profiles.auto.positions.rcv },
            block: { ...settings.positions.block },
            skill: { ...profiles.auto.positions.skill },
          }
        : {
            joystick: { ...profiles.basic.positions.joystick },
            primary: { ...profiles.basic.positions.action },
            jump: { ...profiles.basic.positions.rcv },
            secondary: { ...profiles.basic.positions.slide },
            block: { ...settings.positions.block },
            skill: { ...profiles.basic.positions.skill },
          };

  return {
    ...settings,
    controlMode: mode,
    preset: active.preset,
    handedness: active.handedness,
    opacity: active.opacity,
    buttonScale: active.buttonScale,
    joystickSize: active.joystickSize,
    positions: legacyPositions,
    modeProfiles: profiles,
  };
}

export function switchTouchControlMode(
  current: MobileControlSettings,
  nextMode: TouchControlMode
): MobileControlSettings {
  const profiles = getModeProfiles(current);
  return syncTopLevelFromActiveMode({
    ...current,
    controlMode: nextMode,
    modeProfiles: profiles,
  });
}

export function applyModePreset<TSlot extends string>(
  mode: TouchControlMode,
  current: MobileModeLayoutProfile<TSlot>,
  preset: Exclude<MobileControlPresetId, 'custom'>
): MobileModeLayoutProfile<TSlot> {
  const handedness: 'right' | 'left' = preset === 'left_handed' ? 'left' : 'right';
  const positions = (
    mode === 'basic'
      ? cloneBasicPositions(preset)
      : mode === 'auto'
        ? cloneAutoPositions(preset)
        : cloneDetailedPositions(preset)
  ) as Record<TSlot, MobileControlButtonPos>;
  return {
    ...current,
    preset,
    handedness,
    buttonScale: preset === 'compact_pro' ? 0.9 : 1.0,
    joystickSize: preset === 'compact_pro' ? 0.92 : 1.0,
    positions,
  };
}

export function applyModeHandednessSwitch<TSlot extends string>(
  mode: TouchControlMode,
  current: MobileModeLayoutProfile<TSlot>,
  handedness: 'right' | 'left'
): MobileModeLayoutProfile<TSlot> {
  if (current.handedness === handedness) return current;
  const slots = (
    mode === 'basic'
      ? BASIC_CONTROL_SLOTS
      : mode === 'auto'
        ? AUTO_CONTROL_SLOTS
        : DETAILED_CONTROL_SLOTS
  ) as readonly TSlot[];
  return {
    ...current,
    handedness,
    preset:
      handedness === 'left'
        ? current.preset === 'standard_right'
          ? 'left_handed'
          : 'custom'
        : current.preset === 'left_handed'
          ? 'standard_right'
          : 'custom',
    positions: mirrorRecordHorizontally(current.positions, slots),
  };
}

export function applyMobilePreset(
  current: MobileControlSettings,
  preset: Exclude<MobileControlPresetId, 'custom'>
): MobileControlSettings {
  const handedness: 'right' | 'left' = preset === 'left_handed' ? 'left' : 'right';
  const mode = getActiveTouchControlMode(current);
  const profiles = getModeProfiles(current);
  const nextProfiles =
    mode === 'basic'
      ? {
          ...profiles,
          basic: applyModePreset('basic', profiles.basic, preset),
        }
      : mode === 'auto'
        ? {
            ...profiles,
            auto: applyModePreset('auto', profiles.auto, preset),
          }
        : {
            ...profiles,
            detailed: applyModePreset('detailed', profiles.detailed, preset),
          };

  return {
    ...current,
    preset,
    handedness,
    buttonScale: preset === 'compact_pro' ? 0.88 : 1.0,
    joystickSize: preset === 'compact_pro' ? 0.9 : 1.0,
    positions: clonePresetPositions(preset),
    modeProfiles: nextProfiles,
  };
}

export function applyHandednessSwitch(
  current: MobileControlSettings,
  handedness: 'right' | 'left'
): MobileControlSettings {
  if (current.handedness === handedness) return current;
  const mode = getActiveTouchControlMode(current);
  const profiles = getModeProfiles(current);
  const nextProfiles =
    mode === 'basic'
      ? {
          ...profiles,
          basic: applyModeHandednessSwitch('basic', profiles.basic, handedness),
        }
      : mode === 'auto'
        ? {
            ...profiles,
            auto: applyModeHandednessSwitch('auto', profiles.auto, handedness),
          }
        : {
            ...profiles,
            detailed: applyModeHandednessSwitch('detailed', profiles.detailed, handedness),
          };

  return {
    ...current,
    handedness,
    preset:
      handedness === 'left'
        ? current.preset === 'standard_right'
          ? 'left_handed'
          : 'custom'
        : current.preset === 'left_handed'
          ? 'standard_right'
          : 'custom',
    positions: mirrorPositionsHorizontally(current.positions),
    modeProfiles: nextProfiles,
  };
}

function sanitizeModeProfile<TSlot extends string>(
  raw: unknown,
  mode: TouchControlMode,
  slots: readonly TSlot[],
  fallbackPreset: MobileControlPresetId,
  fallbackHandedness: 'right' | 'left',
  fallbackOpacity: number,
  fallbackButtonScale: number,
  fallbackJoystickSize: number
): MobileModeLayoutProfile<TSlot> {
  const defaultPreset: Exclude<MobileControlPresetId, 'custom'> =
    fallbackPreset === 'custom'
      ? fallbackHandedness === 'left'
        ? 'left_handed'
        : 'standard_right'
      : fallbackPreset;
  const baseDefault = (
    mode === 'basic'
      ? createDefaultBasicProfile(defaultPreset)
      : mode === 'auto'
        ? createDefaultAutoProfile(defaultPreset)
        : createDefaultDetailedProfile(defaultPreset)
  ) as MobileModeLayoutProfile<TSlot>;

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      ...baseDefault,
      preset: fallbackPreset,
      handedness: fallbackHandedness,
      opacity: fallbackOpacity,
      buttonScale: fallbackButtonScale,
      joystickSize: fallbackJoystickSize,
    };
  }

  const obj = raw as Record<string, unknown>;
  const preset: MobileControlPresetId =
    obj.preset === 'standard_right' ||
    obj.preset === 'left_handed' ||
    obj.preset === 'compact_pro' ||
    obj.preset === 'custom'
      ? obj.preset
      : baseDefault.preset;

  const handedness: 'right' | 'left' =
    obj.handedness === 'left' || obj.handedness === 'right'
      ? obj.handedness
      : preset === 'left_handed'
        ? 'left'
        : 'right';

  const basePositionsPreset: Exclude<MobileControlPresetId, 'custom'> =
    preset === 'custom' ? (handedness === 'left' ? 'left_handed' : 'standard_right') : preset;
  const basePositions = (
    mode === 'basic'
      ? cloneBasicPositions(basePositionsPreset)
      : mode === 'auto'
        ? cloneAutoPositions(basePositionsPreset)
        : cloneDetailedPositions(basePositionsPreset)
  ) as Record<TSlot, MobileControlButtonPos>;

  const rawPos =
    obj.positions && typeof obj.positions === 'object' && !Array.isArray(obj.positions)
      ? (obj.positions as Record<string, unknown>)
      : null;

  const positions = { ...basePositions };
  if (rawPos && preset === 'custom') {
    for (const slot of slots) {
      let entry = rawPos[slot];
      // Migrate legacy basic 'jump' -> 'rcv' and legacy detailed 'jump'/'set' -> 'rcv'/'slide'
      if (!entry && mode === 'basic' && slot === 'rcv') {
        entry = rawPos.jump;
      } else if (!entry && mode === 'detailed' && slot === 'rcv') {
        entry = rawPos.jump;
      } else if (!entry && mode === 'detailed' && slot === 'slide') {
        entry = rawPos.set;
      } else if (slot === 'jump' && !rawPos.rcv && (mode === 'basic' || mode === 'detailed')) {
        // Legacy save stored RCV in 'jump'; keep the clean default non-overlapping 'jump' position
        entry = undefined;
      }
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        if (typeof rec.xPct === 'number' && typeof rec.yPct === 'number') {
          positions[slot] = clampMobileButtonPos({ xPct: rec.xPct, yPct: rec.yPct });
        }
      }
    }
  }

  return {
    preset,
    handedness,
    opacity:
      Math.round(
        clampNum(
          typeof obj.opacity === 'number' ? obj.opacity : fallbackOpacity,
          MOBILE_CONTROL_BOUNDS.minOpacity,
          MOBILE_CONTROL_BOUNDS.maxOpacity,
          fallbackOpacity
        ) * 100
      ) / 100,
    buttonScale:
      Math.round(
        clampNum(
          typeof obj.buttonScale === 'number' ? obj.buttonScale : fallbackButtonScale,
          MOBILE_CONTROL_BOUNDS.minScale,
          MOBILE_CONTROL_BOUNDS.maxScale,
          fallbackButtonScale
        ) * 100
      ) / 100,
    joystickSize:
      Math.round(
        clampNum(
          typeof obj.joystickSize === 'number' ? obj.joystickSize : fallbackJoystickSize,
          MOBILE_CONTROL_BOUNDS.minScale,
          MOBILE_CONTROL_BOUNDS.maxScale,
          fallbackJoystickSize
        ) * 100
      ) / 100,
    positions,
  };
}

export function sanitizeMobileControlSettings(raw: unknown): MobileControlSettings {
  const def = createDefaultMobileControlSettings();
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return def;
  }
  const obj = raw as Record<string, unknown>;
  const controlMode: TouchControlMode =
    obj.controlMode === 'detailed'
      ? 'detailed'
      : obj.controlMode === 'auto'
        ? 'auto'
        : 'basic';
  const movementStyle: TouchMovementStyle =
    obj.movementStyle === 'slider'
      ? 'slider'
      : obj.movementStyle === 'joystick'
        ? 'joystick'
        : 'buttons';
  const jumpPlacement: TouchJumpPlacement =
    obj.jumpPlacement === 'left' ? 'left' : 'right';
  // 250ms sub_buttons / 4-way midair swipe removed in favor of crisp Contact-Point tap timing
  const attackSelectMode: TouchAttackSelectMode = 'swipe';
  const showBasicJumpButton =
    typeof obj.showBasicJumpButton === 'boolean' ? obj.showBasicJumpButton : false;
  const onboardingDismissed =
    typeof obj.onboardingDismissed === 'boolean' ? obj.onboardingDismissed : false;

  const preset: MobileControlPresetId =
    obj.preset === 'standard_right' ||
    obj.preset === 'left_handed' ||
    obj.preset === 'compact_pro' ||
    obj.preset === 'custom'
      ? obj.preset
      : def.preset;

  const handedness: 'right' | 'left' =
    obj.handedness === 'left' || obj.handedness === 'right'
      ? obj.handedness
      : preset === 'left_handed'
        ? 'left'
        : 'right';

  const mobilePerformanceMode: MobilePerformanceMode =
    obj.mobilePerformanceMode === 'auto' ||
    obj.mobilePerformanceMode === 'balanced' ||
    obj.mobilePerformanceMode === 'battery'
      ? obj.mobilePerformanceMode
      : def.mobilePerformanceMode;

  const basePositions =
    preset === 'custom'
      ? clonePresetPositions(handedness === 'left' ? 'left_handed' : 'standard_right')
      : clonePresetPositions(preset);

  const rawPos =
    obj.positions && typeof obj.positions === 'object' && !Array.isArray(obj.positions)
      ? (obj.positions as Record<string, unknown>)
      : null;

  const positions = { ...basePositions };
  if (rawPos) {
    for (const slot of MOBILE_CONTROL_SLOTS) {
      const entry = rawPos[slot];
      if (entry && typeof entry === 'object' && !Array.isArray(entry)) {
        const rec = entry as Record<string, unknown>;
        if (typeof rec.xPct === 'number' && typeof rec.yPct === 'number') {
          positions[slot] = clampMobileButtonPos({ xPct: rec.xPct, yPct: rec.yPct });
        }
      }
    }
  }

  const opacity =
    Math.round(
      clampNum(
        typeof obj.opacity === 'number' ? obj.opacity : def.opacity,
        MOBILE_CONTROL_BOUNDS.minOpacity,
        MOBILE_CONTROL_BOUNDS.maxOpacity,
        def.opacity
      ) * 100
    ) / 100;
  const buttonScale =
    Math.round(
      clampNum(
        typeof obj.buttonScale === 'number' ? obj.buttonScale : def.buttonScale,
        MOBILE_CONTROL_BOUNDS.minScale,
        MOBILE_CONTROL_BOUNDS.maxScale,
        def.buttonScale
      ) * 100
    ) / 100;
  const joystickSize =
    Math.round(
      clampNum(
        typeof obj.joystickSize === 'number' ? obj.joystickSize : def.joystickSize,
        MOBILE_CONTROL_BOUNDS.minScale,
        MOBILE_CONTROL_BOUNDS.maxScale,
        def.joystickSize
      ) * 100
    ) / 100;

  const rawProfiles =
    obj.modeProfiles && typeof obj.modeProfiles === 'object' && !Array.isArray(obj.modeProfiles)
      ? (obj.modeProfiles as Record<string, unknown>)
      : null;

  const basicProfile = sanitizeModeProfile<BasicControlSlotId>(
    rawProfiles?.basic,
    'basic',
    BASIC_CONTROL_SLOTS,
    preset,
    handedness,
    opacity,
    buttonScale,
    joystickSize
  );
  const detailedProfile = sanitizeModeProfile<DetailedControlSlotId>(
    rawProfiles?.detailed,
    'detailed',
    DETAILED_CONTROL_SLOTS,
    preset,
    handedness,
    opacity,
    buttonScale,
    joystickSize
  );
  const autoProfile = sanitizeModeProfile<AutoControlSlotId>(
    rawProfiles?.auto,
    'auto',
    AUTO_CONTROL_SLOTS,
    preset,
    handedness,
    opacity,
    buttonScale,
    joystickSize
  );

  const rawAssist =
    obj.assist && typeof obj.assist === 'object' && !Array.isArray(obj.assist)
      ? (obj.assist as Record<string, unknown>)
      : {};
  const defAssist = createDefaultMobileAssist();
  const assist: MobileInputAssistSettings = {
    contactLeniencyBonusPx: Math.round(
      clampNum(
        typeof rawAssist.contactLeniencyBonusPx === 'number'
          ? rawAssist.contactLeniencyBonusPx
          : defAssist.contactLeniencyBonusPx,
        0,
        MOBILE_CONTROL_BOUNDS.maxContactBonusPx,
        defAssist.contactLeniencyBonusPx
      )
    ),
    assistedMovement:
      typeof rawAssist.assistedMovement === 'boolean'
        ? rawAssist.assistedMovement
        : defAssist.assistedMovement,
    autoPositioning:
      typeof rawAssist.autoPositioning === 'boolean'
        ? rawAssist.autoPositioning
        : defAssist.autoPositioning,
    joystickSensitivity:
      Math.round(
        clampNum(
          typeof rawAssist.joystickSensitivity === 'number'
            ? rawAssist.joystickSensitivity
            : defAssist.joystickSensitivity,
          MOBILE_CONTROL_BOUNDS.minSensitivity,
          MOBILE_CONTROL_BOUNDS.maxSensitivity,
          defAssist.joystickSensitivity
        ) * 100
      ) / 100,
  };

  return {
    controlMode,
    movementStyle,
    jumpPlacement,
    attackSelectMode,
    showBasicJumpButton,
    onboardingDismissed,
    preset,
    handedness,
    opacity,
    buttonScale,
    joystickSize,
    hapticFeedback:
      typeof obj.hapticFeedback === 'boolean' ? obj.hapticFeedback : def.hapticFeedback,
    mobilePerformanceMode,
    positions,
    modeProfiles: {
      basic: basicProfile,
      detailed: detailedProfile,
      auto: autoProfile,
    },
    assist,
  };
}

/**
 * Legacy helper retained for backward compatibility with existing tests.
 */
export function resolveJoystickVector(
  dx: number,
  dy: number,
  maxRadius: number,
  sensitivity: number = 1.0,
  deadzone: number = MOBILE_CONTROL_BOUNDS.joystickDeadzone
): {
  knobX: number;
  knobY: number;
  axisX: number;
  axisY: number;
  magnitude: number;
  left: boolean;
  right: boolean;
  up: boolean;
  down: boolean;
} {
  const safeRadius = Math.max(12, maxRadius);
  const dist = Math.hypot(dx, dy);
  const clampedDist = Math.min(dist, safeRadius);
  const angle = dist > 0.0001 ? Math.atan2(dy, dx) : 0;
  const knobX = Math.cos(angle) * clampedDist;
  const knobY = Math.sin(angle) * clampedDist;

  const rawNorm = clampedDist / safeRadius;
  const sens = clampNum(
    sensitivity,
    MOBILE_CONTROL_BOUNDS.minSensitivity,
    MOBILE_CONTROL_BOUNDS.maxSensitivity,
    1.0
  );
  const dz = clampNum(deadzone, 0.02, 0.4, MOBILE_CONTROL_BOUNDS.joystickDeadzone);

  if (rawNorm < dz) {
    return {
      knobX,
      knobY,
      axisX: 0,
      axisY: 0,
      magnitude: 0,
      left: false,
      right: false,
      up: false,
      down: false,
    };
  }

  const rescaled = Math.min(1, ((rawNorm - dz) / (1 - dz)) * sens);
  const axisX = Math.max(-1, Math.min(1, Math.cos(angle) * rescaled));
  const axisY = Math.max(-1, Math.min(1, Math.sin(angle) * rescaled));

  return {
    knobX,
    knobY,
    axisX,
    axisY,
    magnitude: rescaled,
    left: axisX <= -0.28,
    right: axisX >= 0.28,
    up: axisY <= -0.42,
    down: axisY >= 0.42,
  };
}

export function resolveMobileVfxPreset(
  mode: MobilePerformanceMode,
  isTouchOrCompact: boolean
): VfxQualityPreset {
  if (mode === 'battery') return 'low';
  if (mode === 'balanced') return 'high';
  return isTouchOrCompact ? 'medium' : 'high';
}
