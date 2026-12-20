import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react';
import { MATCH_BUTTON_LABELS, MATCH_HUD_LABELS } from '../game/labels.en';
import {
  TOUCH_AUTO_BTN_SIZE_PX,
  TOUCH_AUTO_SKILL_SIZE_PX,
  TOUCH_BASIC_ACTION_SIZE_PX,
  TOUCH_BASIC_BLOCK_SIZE_PX,
  TOUCH_BASIC_JUMP_SIZE_PX,
  TOUCH_BASIC_RCV_SIZE_PX,
  TOUCH_BASIC_SKILL_SIZE_PX,
  TOUCH_BASIC_SLIDE_SIZE_PX,
  TOUCH_DETAILED_BLOCK_SIZE_PX,
  TOUCH_DETAILED_RCV_SIZE_PX,
  TOUCH_DETAILED_SKILL_SIZE_PX,
  TOUCH_DETAILED_SLIDE_SIZE_PX,
  TOUCH_DETAILED_SPIKE_SIZE_PX,
  TOUCH_HIT_AREA_SCALE,
  TOUCH_JOYSTICK_KNOB_PX,
  TOUCH_JOYSTICK_SIZE_PX,
  TOUCH_MOVE_BTN_GAP_PX,
  TOUCH_MOVE_BTN_HEIGHT_PX,
  TOUCH_MOVE_BTN_WIDTH_PX,
  TOUCH_SLIDER_HEIGHT_PX,
  TOUCH_SLIDER_THUMB_PX,
  TOUCH_SLIDER_WIDTH_PX,
  TOUCH_SWITCH_CHAR_SIZE_PX,
  getActiveTouchControlMode,
  getModeProfiles,
  resolveHorizontalSliderAxis,
  resolveJoystickVector,
} from '../game/mobileControls';
import type {
  ContextualAction,
  MobileControlButtonPos,
  MobileControlSettings,
  PlayerRole,
  RallyPhase,
  ServeState,
  ServeType,
  TeamSide,
  TouchJumpPlacement,
  TouchMovementStyle,
  TutorialHighlightKey,
} from '../game/types';
import { MangaButton, MangaModal, MangaTag } from './ui';

export type TouchActionKey =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'jump'
  | 'action'
  | 'skill'
  | 'spike'
  | 'rcv'
  | 'slide'
  | 'block'
  | 'feint'
  | 'short_spike'
  | 'long_spike';

export interface TouchControlsProps {
  visible: boolean;
  settings: MobileControlSettings;
  separateJumpButton?: boolean;
  rallyPhase: RallyPhase;
  serveState?: ServeState;
  isHumanServing: boolean;
  serveStyle?: ServeType | 'underhand' | 'overhand' | 'jump' | 'float';
  timingQuality?: number | null;
  humanGrounded?: boolean;
  humanNearNet?: boolean;
  opponentAttacking?: boolean;
  ballHighNearHead?: boolean;
  ballInSpikeZone?: boolean;
  recommendedAction?: ContextualAction;
  touchTeam: TeamSide | null;
  touchCount: number;
  skillName?: string;
  skillColor: string;
  skillReady: boolean;
  skillActive: boolean;
  skillCooldownRatio: number;
  skillCooldownSec: number;
  skillIsPassive?: boolean;
  humanHasActiveSkill?: boolean;
  skillMode?: 'stance' | 'rally' | 'passive';
  activeStance?: string | null;
  gaugeColor?: string;
  gaugeLabel?: string;
  spikeStyle?: 'energize';
  energizeCharging?: boolean;
  energizeGauge?: number;
  humanJumpCharging?: boolean;
  humanJumpChargeRatio?: number;
  humanJumpBoomZone?: boolean;
  humanReceiveStance?: boolean;
  humanRole?: PlayerRole;
  canSwitchCharacter?: boolean;
  switchCooldownActive?: boolean;
  approachMode?: boolean;
  approachJumpReady?: boolean;
  tutorialHighlightKeys?: TutorialHighlightKey[];
  onInput: (key: TouchActionKey, down: boolean, holdDurationMs?: number) => void;
  onAxisChange: (axisX: number, axisY: number) => void;
  onSwitchCharacter?: () => void;
  onMobileAction?: (
    intent: 'serve_float' | 'serve_jump' | 'receive' | 'set' | 'block'
  ) => void;
  onSelectServeStyle?: (style: 'underhand' | 'overhand' | 'jump' | 'float') => void;
}

type ActionSilhouetteKind =
  | 'slide'
  | 'rcv'
  | 'set'
  | 'feint'
  | 'spike'
  | 'block'
  | 'serve'
  | 'float'
  | 'jump'
  | 'short'
  | 'deep'
  | 'skill';

function triggerHaptic(enabled: boolean, pattern: number | number[] = 8): void {
  if (!enabled) return;
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch {
    // Ignore unsupported vibration APIs
  }
}

/**
 * Minimalist volleyball player action silhouette SVG icons for in-match touch buttons.
 */
function renderActionSilhouetteIcon(kind: ActionSilhouetteKind, iconPx: number) {
  const s = Math.max(18, Math.min(28, iconPx));
  switch (kind) {
    case 'slide':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Diving player silhouette + floor speed lines + ball */}
          <circle cx="18.5" cy="9.5" r="2.2" fill="currentColor" opacity="0.9" />
          <circle cx="13.5" cy="12" r="2.1" fill="currentColor" />
          <path
            d="M4 15.5L11.5 13L17.5 13.5M11.5 13L7 11.5M3 18.5H19"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'set':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Overhead setting hands + ball */}
          <circle cx="12" cy="5.5" r="2.6" fill="currentColor" />
          <circle cx="12" cy="13" r="2.1" fill="currentColor" />
          <path
            d="M7.5 10L10 13.5L12 19.5M16.5 10L14 13.5L12 19.5"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'feint':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Soft drop-shot arc + player tip */}
          <circle cx="17.5" cy="8.5" r="2.2" fill="currentColor" />
          <circle cx="9.5" cy="11" r="2" fill="currentColor" />
          <path
            d="M9.5 13.2L14.5 9.5M6.5 18.5L9.5 13.2L11.5 18.5M15 6C17.5 5.5 19.5 7 20.5 11"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'rcv':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Forearm bump receive silhouette */}
          <circle cx="16.5" cy="7.5" r="2.4" fill="currentColor" />
          <circle cx="9.5" cy="10" r="2.1" fill="currentColor" />
          <path
            d="M9 12.5L15.5 12M9 12.5L7.2 16.5L5.5 20M7.2 16.5L11.5 19.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'block':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Net blocker silhouette with raised arms */}
          <circle cx="12" cy="10.5" r="2.1" fill="currentColor" />
          <path
            d="M8.5 4.5V11L12 13L15.5 11V4.5M12 13V19.5M4.5 8H7M17 8H19.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'serve':
    case 'float':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Serving strike silhouette + ball motion */}
          <circle cx="17" cy="6.5" r="2.5" fill="currentColor" />
          <circle cx="9.5" cy="10.5" r="2" fill="currentColor" />
          <path
            d="M5.5 12L9.5 13L14.5 8.5M9.5 13L8 19.5M9.5 16L13 19.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'jump':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Upward leap chevrons */}
          <path
            d="M7 11L12 6L17 11M7 17L12 12L17 17"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'skill':
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M13 3L5.5 13.5H12L11 21L18.5 10.5H12L13 3Z"
            fill="currentColor"
          />
        </svg>
      );
    case 'short':
    case 'deep':
    case 'spike':
    default:
      return (
        <svg
          width={s}
          height={s}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className="shrink-0"
        >
          {/* Jumping spiker silhouette + downward ball strike */}
          <circle cx="17.5" cy="6.5" r="2.5" fill="currentColor" />
          <circle cx="10" cy="9.5" r="2.1" fill="currentColor" />
          <path
            d="M5.5 8.5L10.2 11.8L15 7.5M10.2 11.8L7.5 17.5M10.2 14.5L13.5 18.5M17.5 10.5L20.5 14.5"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function TouchControls({
  visible,
  settings,
  separateJumpButton = false,
  rallyPhase,
  isHumanServing,
  humanGrounded = true,
  humanNearNet = false,
  opponentAttacking = false,
  ballHighNearHead = false,
  touchTeam,
  touchCount,
  skillColor,
  skillReady,
  skillActive,
  skillCooldownRatio,
  skillIsPassive = false,
  humanHasActiveSkill,
  skillMode,
  activeStance,
  spikeStyle,
  energizeCharging = false,
  humanJumpCharging = false,
  humanJumpChargeRatio = 0,
  humanJumpBoomZone = false,
  humanReceiveStance = false,
  humanRole = 'WS',
  canSwitchCharacter = false,
  switchCooldownActive = false,
  tutorialHighlightKeys = [],
  onInput,
  onAxisChange,
  onSwitchCharacter,
}: TouchControlsProps) {
  const mode = getActiveTouchControlMode(settings);
  const profiles = getModeProfiles(settings);
  const activeProfile =
    mode === 'detailed' ? profiles.detailed : mode === 'auto' ? profiles.auto : profiles.basic;
  const movementStyle: TouchMovementStyle = settings.movementStyle ?? 'buttons';
  const jumpPlacement: TouchJumpPlacement = settings.jumpPlacement ?? 'right';

  const rootRef = useRef<HTMLDivElement | null>(null);
  const movePadRef = useRef<HTMLDivElement | null>(null);
  const movePointerIdRef = useRef<number | null>(null);
  const currentMoveDirRef = useRef<-1 | 0 | 1>(0);
  const currentMoveSpeedRef = useRef<number>(0);
  const [moveDir, setMoveDir] = useState<-1 | 0 | 1>(0);
  const [sliderKnobX, setSliderKnobX] = useState<number>(0);
  const [joystickKnob, setJoystickKnob] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [sliderActive, setSliderActive] = useState<boolean>(false);

  const activeButtonPointersRef = useRef<
    Map<
      string,
      {
        pointerId: number;
        startedAt: number;
      }
    >
  >(new Map());
  const [pressedButtons, setPressedButtons] = useState<Record<string, boolean>>({});
  const [deniedShake, setDeniedShake] = useState<Record<string, number>>({});
  const deniedTimersRef = useRef<Record<string, number>>({});

  // Track which engine action key the rightmost contextual button emitted on press so release matches cleanly
  const primaryEmittedKeyRef = useRef<'spike' | 'block'>('spike');

  const btnScale = activeProfile.buttonScale;
  const joyScale = activeProfile.joystickSize;
  const controlOpacity = activeProfile.opacity;

  const syncMovementToEngine = useCallback(
    (dir: -1 | 0 | 1, axisX: number) => {
      onAxisChange(axisX, 0);
      if (dir === -1) {
        onInput('left', true);
        onInput('right', false);
      } else if (dir === 1) {
        onInput('right', true);
        onInput('left', false);
      } else {
        onInput('left', false);
        onInput('right', false);
      }
    },
    [onAxisChange, onInput]
  );

  const resetMovement = useCallback(() => {
    movePointerIdRef.current = null;
    currentMoveDirRef.current = 0;
    currentMoveSpeedRef.current = 0;
    setMoveDir(0);
    setSliderKnobX(0);
    setJoystickKnob({ x: 0, y: 0 });
    setSliderActive(false);
    syncMovementToEngine(0, 0);
  }, [syncMovementToEngine]);

  const releaseAllButtons = useCallback(() => {
    activeButtonPointersRef.current.clear();
    setPressedButtons({});
    onInput('jump', false, 0);
    onInput('action', false, 0);
    onInput('spike', false, 0);
    onInput('rcv', false, 0);
    onInput('slide', false, 0);
    onInput('block', false, 0);
    onInput('feint', false, 0);
    onInput('short_spike', false, 0);
    onInput('long_spike', false, 0);
    onInput('skill', false, 0);
  }, [onInput]);

  useEffect(() => {
    if (!visible) {
      resetMovement();
      releaseAllButtons();
    }
  }, [visible, resetMovement, releaseAllButtons]);

  useEffect(() => {
    const timers = deniedTimersRef.current;
    return () => {
      Object.values(timers).forEach((t) => window.clearTimeout(t));
    };
  }, []);

  // Dev-only bounding-box intersection assertion across all visible touch targets
  useEffect(() => {
    if (!visible || !import.meta.env.DEV) return;
    const root = rootRef.current;
    if (!root) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-touch-target]'));
    for (let i = 0; i < targets.length; i++) {
      const a = targets[i];
      const ra = a.getBoundingClientRect();
      if (ra.width <= 0 || ra.height <= 0) continue;
      for (let j = i + 1; j < targets.length; j++) {
        const b = targets[j];
        const rb = b.getBoundingClientRect();
        if (rb.width <= 0 || rb.height <= 0) continue;
        const overlapX = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
        const overlapY = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
        if (overlapX > 1 && overlapY > 1) {
          console.warn(
            '[TouchControls] Overlapping touch button bounding boxes detected:',
            a.getAttribute('data-touch-target'),
            b.getAttribute('data-touch-target'),
            { overlapX: Math.round(overlapX), overlapY: Math.round(overlapY) }
          );
        }
      }
    }
  }, [visible, mode, movementStyle, separateJumpButton, jumpPlacement, activeProfile]);

  if (!visible) return null;

  const triggerDeniedFeedback = (id: string) => {
    setDeniedShake((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
    if (deniedTimersRef.current[id]) {
      window.clearTimeout(deniedTimersRef.current[id]);
    }
    deniedTimersRef.current[id] = window.setTimeout(() => {
      setDeniedShake((prev) => {
        if (!prev[id]) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });
    }, 240);
  };

  const setButtonVisualPressed = (id: string, down: boolean) => {
    setPressedButtons((prev) => (prev[id] === down ? prev : { ...prev, [id]: down }));
  };

  // === 1. MOVEMENT PAD HANDLERS (2-BUTTON / JOYSTICK / SLIDER) ===

  const updateMovementFromPointer = (clientX: number, clientY: number) => {
    const pad = movePadRef.current;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const centerX = rect.left + rect.width * 0.5;
    const centerY = rect.top + rect.height * 0.5;
    const dx = clientX - centerX;
    const dy = clientY - centerY;

    if (movementStyle === 'joystick') {
      const maxRadius = Math.max(22, (TOUCH_JOYSTICK_SIZE_PX * joyScale - TOUCH_JOYSTICK_KNOB_PX * joyScale) * 0.5);
      const res = resolveJoystickVector(
        dx,
        dy,
        maxRadius,
        settings.assist.joystickSensitivity
      );
      const nextDir: -1 | 0 | 1 = res.left ? -1 : res.right ? 1 : 0;
      const prevDir = currentMoveDirRef.current;
      currentMoveDirRef.current = nextDir;
      currentMoveSpeedRef.current = Math.abs(res.axisX);
      setMoveDir(nextDir);
      setJoystickKnob({ x: res.knobX, y: res.knobY * 0.35 });
      if (nextDir !== prevDir && nextDir !== 0) {
        triggerHaptic(settings.hapticFeedback, 6);
      }
      onAxisChange(res.axisX, 0);
      if (nextDir === 0) {
        onInput('left', false);
        onInput('right', false);
      }
      return;
    }

    if (movementStyle === 'slider') {
      const maxTravel = Math.max(24, (rect.width - TOUCH_SLIDER_THUMB_PX * joyScale) * 0.46);
      const res = resolveHorizontalSliderAxis(
        dx,
        maxTravel,
        settings.assist.joystickSensitivity
      );
      const prevDir = currentMoveDirRef.current;
      currentMoveDirRef.current = res.dir;
      currentMoveSpeedRef.current = res.speedRatio;
      setMoveDir(res.dir);
      setSliderKnobX(res.knobX);
      if (res.dir !== prevDir && res.dir !== 0) {
        triggerHaptic(settings.hapticFeedback, 6);
      }
      onAxisChange(res.axisX, 0);
      if (res.dir === 0) {
        onInput('left', false);
        onInput('right', false);
      }
      return;
    }

    // Default 'buttons' (2-Button square pad: ◀ LEFT | ▶ RIGHT)
    const nextDir: -1 | 1 = dx <= 0 ? -1 : 1;
    const prevDir = currentMoveDirRef.current;
    currentMoveDirRef.current = nextDir;
    currentMoveSpeedRef.current = 1;
    if (nextDir !== prevDir) {
      setMoveDir(nextDir);
      if (prevDir !== 0) {
        triggerHaptic(settings.hapticFeedback, 6);
      }
    }
    syncMovementToEngine(nextDir, nextDir);
  };

  const handleMoveDown = (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (movePointerIdRef.current !== null) return;
    movePointerIdRef.current = e.pointerId;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    if (movementStyle === 'slider' || movementStyle === 'joystick') {
      setSliderActive(true);
    }
    triggerHaptic(settings.hapticFeedback, 7);
    updateMovementFromPointer(e.clientX, e.clientY);
  };

  const handleMoveMove = (e: PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    updateMovementFromPointer(e.clientX, e.clientY);
  };

  const handleMoveEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (movePointerIdRef.current !== e.pointerId) return;
    e.preventDefault();
    resetMovement();
  };

  // === 2. DIRECT POINTERDOWN -> HOLDDURATION -> POINTERUP BINDER ===

  const bindDirectHoldButton = (
    id: string,
    opts: {
      valid: boolean;
      onPress: () => void;
      onRelease: (holdDurationMs: number) => void;
    }
  ) => ({
    onPointerDown: (e: PointerEvent<HTMLButtonElement>) => {
      e.preventDefault();
      e.stopPropagation();
      if (!opts.valid) {
        triggerDeniedFeedback(id);
        return;
      }
      if (activeButtonPointersRef.current.has(id)) return;
      activeButtonPointersRef.current.set(id, {
        pointerId: e.pointerId,
        startedAt: performance.now(),
      });
      e.currentTarget.setPointerCapture?.(e.pointerId);
      setButtonVisualPressed(id, true);
      triggerHaptic(settings.hapticFeedback, 8);
      opts.onPress();
    },
    onPointerUp: (e: PointerEvent<HTMLButtonElement>) => {
      const rec = activeButtonPointersRef.current.get(id);
      if (!rec || rec.pointerId !== e.pointerId) return;
      e.preventDefault();
      activeButtonPointersRef.current.delete(id);
      setButtonVisualPressed(id, false);
      opts.onRelease(Math.max(0, performance.now() - rec.startedAt));
    },
    onPointerCancel: (e: PointerEvent<HTMLButtonElement>) => {
      const rec = activeButtonPointersRef.current.get(id);
      if (!rec || rec.pointerId !== e.pointerId) return;
      activeButtonPointersRef.current.delete(id);
      setButtonVisualPressed(id, false);
      opts.onRelease(Math.max(0, performance.now() - rec.startedAt));
    },
    onLostPointerCapture: () => {
      const rec = activeButtonPointersRef.current.get(id);
      if (!rec) return;
      activeButtonPointersRef.current.delete(id);
      setButtonVisualPressed(id, false);
      opts.onRelease(Math.max(0, performance.now() - rec.startedAt));
    },
  });

  // === 3. IN-SLOT CONTEXTUAL STATE LABELS & CLASSIC COLOR PALETTE ===

  const isServeReady = isHumanServing && rallyPhase === 'serve_ready';
  const isServeTossed = isHumanServing && rallyPhase === 'serve_tossed';
  const isRally = rallyPhase === 'rally';

  const resolvedSkillMode = skillMode ?? (skillIsPassive ? 'passive' : 'rally');
  const hasActiveSkill =
    humanHasActiveSkill !== undefined ? humanHasActiveSkill : resolvedSkillMode !== 'passive';
  const isStanceSkill = resolvedSkillMode === 'stance';
  const stanceLabel =
    activeStance === 'adagio'
      ? 'ADAGIO'
      : activeStance === 'allegro'
        ? 'ALLEGRO'
        : activeStance === 'mirage'
          ? 'MIRAGE'
          : activeStance === 'phantom'
            ? 'PHANTOM'
            : (activeStance ?? MATCH_BUTTON_LABELS.STANCE).toUpperCase();
  const resolvedSkillValid = isStanceSkill ? true : skillReady && !skillActive;
  const skillFillPct = Math.round((1 - skillCooldownRatio) * 100);

  const isTouch2Set =
    !isHumanServing &&
    humanGrounded &&
    isRally &&
    ((touchTeam === 'left' && touchCount === 1) || (touchTeam === 'left' && ballHighNearHead));

  const isEnergizeUser = spikeStyle === 'energize';

  // Dedicated BLOCK button glow when ball is on opponent side (ready to jump-block at net)
  const blockContextActive =
    !isHumanServing && isRally && (touchTeam === 'right' || opponentAttacking);

  const basicPrimaryLabel =
    isServeReady || isServeTossed
      ? MATCH_BUTTON_LABELS.SERVE
      : !humanGrounded
        ? MATCH_BUTTON_LABELS.SPIKE
        : humanJumpCharging
          ? humanJumpBoomZone
            ? 'BOOM!'
            : 'JUMP'
          : 'SPIKE';

  const basicPrimaryIcon: ActionSilhouetteKind =
    isServeReady || isServeTossed
      ? 'serve'
      : humanGrounded && humanJumpCharging
        ? 'jump'
        : 'spike';

  const basicPrimaryBg =
    isServeReady || isServeTossed
      ? '#14101A'
      : humanJumpCharging && humanJumpBoomZone
        ? '#D97706'
        : (isEnergizeUser && energizeCharging) || humanJumpCharging
          ? '#2563EB'
          : '#1E6BFF';
  const basicPrimaryBorder =
    isServeReady || isServeTossed
      ? '#22D3EE'
      : humanJumpCharging && humanJumpBoomZone
        ? '#FFD400'
        : '#93C5FD';

  // RCV / FEINT button: Hold on ground = Receive Stance, Touch 2 = Set, Mid-air = Feint
  const basicMiddleLabel = isServeReady
    ? MATCH_BUTTON_LABELS.FLOAT
    : !humanGrounded
      ? MATCH_BUTTON_LABELS.FEINT
      : isTouch2Set
        ? MATCH_BUTTON_LABELS.SET
        : MATCH_BUTTON_LABELS.RCV;
  const basicMiddleIcon: ActionSilhouetteKind = isServeReady
    ? 'float'
    : !humanGrounded
      ? 'feint'
      : isTouch2Set
        ? 'set'
        : 'rcv';
  const basicMiddleBg = isServeReady
    ? '#1E6BFF'
    : !humanGrounded
      ? '#7C3AED'
      : humanReceiveStance
        ? '#0284C7'
        : isTouch2Set
          ? '#0369A1'
          : '#14101A';
  const basicMiddleBorder = isServeReady
    ? '#93C5FD'
    : !humanGrounded
      ? '#DDD6FE'
      : humanReceiveStance
        ? '#7DD3FC'
        : isTouch2Set
          ? '#7DD3FC'
          : '#38BDF8';

  // Auto mode RCV button (auto-switches to BLOCK at net)
  const shouldAutoBlockOnRcv =
    mode === 'auto' &&
    !isHumanServing &&
    humanNearNet &&
    isRally &&
    opponentAttacking &&
    touchTeam !== 'left';

  const autoRcvLabel = shouldAutoBlockOnRcv
    ? MATCH_BUTTON_LABELS.BLOCK
    : isServeReady
      ? MATCH_BUTTON_LABELS.SERVE
      : !humanGrounded
        ? MATCH_BUTTON_LABELS.FEINT
        : isTouch2Set
          ? MATCH_BUTTON_LABELS.SET
          : MATCH_BUTTON_LABELS.RCV;
  const autoRcvIcon: ActionSilhouetteKind = shouldAutoBlockOnRcv
    ? 'block'
    : isServeReady
      ? 'serve'
      : !humanGrounded
        ? 'feint'
        : isTouch2Set
          ? 'set'
          : 'rcv';
  const autoRcvBg = shouldAutoBlockOnRcv
    ? '#D97706'
    : isTouch2Set
      ? '#0369A1'
      : '#14101A';
  const autoRcvBorder = shouldAutoBlockOnRcv
    ? '#FDE047'
    : isServeReady
      ? '#22D3EE'
      : isTouch2Set
        ? '#7DD3FC'
        : '#38BDF8';

  const detailedRcvLabel = isServeReady
    ? MATCH_BUTTON_LABELS.SERVE
    : !humanGrounded
      ? MATCH_BUTTON_LABELS.FEINT
      : isTouch2Set
        ? MATCH_BUTTON_LABELS.SET
        : MATCH_BUTTON_LABELS.RCV;
  const detailedRcvIcon: ActionSilhouetteKind = isServeReady
    ? 'serve'
    : !humanGrounded
      ? 'feint'
      : isTouch2Set
        ? 'set'
        : 'rcv';

  const posStyle = (pos: MobileControlButtonPos, hitW: number, hitH: number = hitW) => {
    const halfW = Math.ceil(hitW * 0.5) + 4;
    const halfH = Math.ceil(hitH * 0.5) + 4;
    return {
      left: `clamp(${halfW}px, ${pos.xPct}%, calc(100% - ${halfW}px))`,
      top: `clamp(${halfH}px, ${pos.yPct}%, calc(100% - ${halfH}px))`,
      width: `${hitW}px`,
      height: `${hitH}px`,
      transform: 'translate(-50%, -50%)',
    };
  };

  const isHighlighted = (key?: TutorialHighlightKey) =>
    Boolean(key && tutorialHighlightKeys.includes(key));

  const renderCircleButton = (cfg: {
    id: string;
    testId: string;
    ariaLabel: string;
    pos: MobileControlButtonPos;
    visSize: number;
    bg: string;
    border: string;
    textColor: string;
    label: string;
    iconKind: ActionSilhouetteKind;
    valid: boolean;
    skillBar?: boolean;
    chargeRatio?: number;
    chargeBoom?: boolean;
    brightGlow?: boolean;
    highlightKey?: TutorialHighlightKey;
    highlightSecondaryKey?: TutorialHighlightKey;
    bindProps: Record<string, unknown>;
  }) => {
    const safeVisSize = Math.max(44, cfg.visSize);
    const hitDiam = Math.max(48, Math.round(safeVisSize * TOUCH_HIT_AREA_SCALE));
    const isPressed = Boolean(pressedButtons[cfg.id]);
    const isShaking = Boolean(deniedShake[cfg.id]);
    const pulsed = isHighlighted(cfg.highlightKey) || isHighlighted(cfg.highlightSecondaryKey);
    const restingOpacity = cfg.brightGlow ? Math.min(1, controlOpacity + 0.16) : cfg.valid ? controlOpacity : 0.38;
    const hasChargeFill = (cfg.chargeRatio ?? 0) > 0.02;

    return (
      <button
        key={cfg.id}
        type="button"
        tabIndex={-1}
        data-testid={cfg.testId}
        data-hit-area={`btn-${cfg.id}`}
        data-tutorial-highlight={pulsed ? 'true' : undefined}
        aria-label={cfg.ariaLabel}
        {...cfg.bindProps}
        className="sg-game-control pointer-events-auto absolute flex items-center justify-center rounded-full bg-transparent p-0"
        style={{
          ...posStyle(cfg.pos, hitDiam),
          opacity: isPressed ? 1.0 : restingOpacity,
          zIndex: isPressed ? 35 : pulsed || cfg.brightGlow ? 32 : 20,
        }}
      >
        <span
          key={isShaking ? `shake-${deniedShake[cfg.id]}` : 'idle'}
          data-touch-target={`btn-${cfg.id}`}
          className={`font-anton pointer-events-none relative flex flex-col items-center justify-center overflow-hidden rounded-full border-2 leading-none tracking-wide transition-transform duration-75 ${
            isShaking ? 'sg-denied-shake' : ''
          } ${pulsed ? 'animate-pulse ring-4 ring-[#FFD400]' : cfg.brightGlow ? 'ring-2 ring-[#FDE047]' : ''}`}
          style={{
            width: `${safeVisSize}px`,
            height: `${safeVisSize}px`,
            backgroundColor: cfg.bg,
            borderColor: pulsed || cfg.chargeBoom ? '#FFD400' : cfg.border,
            color: cfg.textColor,
            transform: isPressed ? 'scale(0.93)' : cfg.brightGlow ? 'scale(1.04)' : 'scale(1)',
            boxShadow: isPressed
              ? `0 0 0 2px ${cfg.border}, 1px 1px 0 #14101A`
              : cfg.brightGlow
                ? '0 0 14px rgba(253, 224, 71, 0.58), 0 2px 6px rgba(0, 0, 0, 0.45)'
                : '0 2px 6px rgba(0, 0, 0, 0.45)',
          }}
        >
          {hasChargeFill && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 opacity-55 transition-all duration-75"
              style={{
                height: `${Math.round(Math.min(1, cfg.chargeRatio ?? 0) * 100)}%`,
                backgroundColor: cfg.chargeBoom ? '#FFD400' : '#38BDF8',
              }}
            />
          )}
          {cfg.skillBar && !skillReady && !skillActive && (
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-0 opacity-45"
              style={{
                height: `${skillFillPct}%`,
                backgroundColor: skillColor,
              }}
            />
          )}

          <span className="relative z-10 flex items-center justify-center">
            {renderActionSilhouetteIcon(cfg.iconKind, Math.round(safeVisSize * 0.36))}
          </span>

          <span
            className="relative z-10 mt-0.5 max-w-[90%] truncate whitespace-nowrap tracking-wider uppercase"
            style={{
              fontSize: `clamp(9.5px, ${Math.round(safeVisSize * 0.19)}px, 13px)`,
            }}
          >
            {cfg.label}
          </span>
        </span>
      </button>
    );
  };

  const renderDedicatedJumpButton = (pos: MobileControlButtonPos, visSize: number) => {
    if (!separateJumpButton) return null;
    // When jumpPlacement is 'left' in Basic/Detailed mode, the jump button is rendered as the 3rd square in the left cluster
    if (jumpPlacement === 'left' && mode !== 'auto') return null;
    const canJumpNow = humanGrounded && !isServeReady;
    return renderCircleButton({
      id: 'jump',
      testId: 'touch-btn-jump',
      ariaLabel: MATCH_BUTTON_LABELS.JUMP,
      pos,
      visSize,
      bg: '#EA580C',
      border: '#FED7AA',
      textColor: '#FFFFFF',
      label: MATCH_BUTTON_LABELS.JUMP,
      iconKind: 'jump',
      valid: canJumpNow,
      highlightKey: 'jump',
      bindProps: bindDirectHoldButton('jump', {
        valid: canJumpNow,
        onPress: () => onInput('jump', true),
        onRelease: () => onInput('jump', false),
      }),
    });
  };

  // Fixed Top-Left SKILL button (ONLY rendered when humanHasActiveSkill === true)
  const renderFixedTopLeftSkill = (sizePx: number) => {
    if (!hasActiveSkill) return null;
    const skillPos: MobileControlButtonPos =
      activeProfile.handedness === 'left' ? { xPct: 92, yPct: 24 } : { xPct: 8, yPct: 24 };
    const activeBorder = isStanceSkill
      ? activeStance === 'adagio' || activeStance === 'mirage'
        ? '#22D3EE'
        : '#FFD400'
      : skillActive || skillReady
        ? '#FFD400'
        : 'rgba(226, 232, 240, 0.45)';
    const skillBg = isStanceSkill
      ? '#0369A1'
      : skillActive
        ? '#D97706'
        : '#14101A';
    return renderCircleButton({
      id: 'skill',
      testId: 'touch-btn-skill',
      ariaLabel: isStanceSkill ? `${MATCH_BUTTON_LABELS.STANCE}: ${stanceLabel}` : MATCH_BUTTON_LABELS.SKILL,
      pos: skillPos,
      visSize: sizePx,
      bg: skillBg,
      border: activeBorder,
      textColor: '#FFFFFF',
      label: isStanceSkill ? stanceLabel : MATCH_BUTTON_LABELS.SKILL,
      iconKind: 'skill',
      valid: resolvedSkillValid,
      skillBar: !isStanceSkill,
      highlightKey: 'skill',
      bindProps: bindDirectHoldButton('skill', {
        valid: resolvedSkillValid,
        onPress: () => onInput('skill', true),
        onRelease: () => onInput('skill', false),
      }),
    });
  };

  // Compact 46px Switch Character button beside SKILL (separated from bottom thumb cluster to avoid accidental taps)
  const renderSwitchCharacterButton = () => {
    if (!canSwitchCharacter || !onSwitchCharacter) return null;
    const isLeft = activeProfile.handedness === 'left';
    const switchPos: MobileControlButtonPos = isLeft
      ? { xPct: hasActiveSkill ? 83 : 92, yPct: 24 }
      : { xPct: hasActiveSkill ? 17 : 8, yPct: 24 };
    const visSize = Math.round(TOUCH_SWITCH_CHAR_SIZE_PX * Math.min(1.15, Math.max(0.92, btnScale)));
    const hitDiam = Math.max(48, Math.round(visSize * TOUCH_HIT_AREA_SCALE));
    const isPressed = Boolean(pressedButtons.switch_char);
    const roleBadge = humanRole === 'S' ? 'SE' : humanRole;
    return (
      <button
        key="switch_char"
        type="button"
        tabIndex={-1}
        data-testid="touch-btn-switch-char"
        data-hit-area="btn-switch-char"
        aria-label={`Đổi nhân vật (${roleBadge})`}
        onPointerDown={(e) => {
          e.preventDefault();
          e.stopPropagation();
          if (switchCooldownActive) return;
          setButtonVisualPressed('switch_char', true);
          triggerHaptic(settings.hapticFeedback, 7);
          onSwitchCharacter();
        }}
        onPointerUp={(e) => {
          e.preventDefault();
          setButtonVisualPressed('switch_char', false);
        }}
        onPointerCancel={() => setButtonVisualPressed('switch_char', false)}
        className="sg-game-control pointer-events-auto absolute flex items-center justify-center rounded-full bg-transparent p-0"
        style={{
          ...posStyle(switchPos, hitDiam),
          opacity: isPressed ? 1 : switchCooldownActive ? 0.48 : Math.min(1, controlOpacity + 0.08),
          zIndex: isPressed ? 35 : 24,
        }}
      >
        <span
          data-touch-target="btn-switch-char"
          className="font-anton pointer-events-none flex flex-col items-center justify-center rounded-full border-2 leading-none transition-transform duration-75"
          style={{
            width: `${visSize}px`,
            height: `${visSize}px`,
            backgroundColor: '#1E293B',
            borderColor: '#FFD400',
            color: '#FFFFFF',
            transform: isPressed ? 'scale(0.92)' : 'scale(1)',
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
          }}
        >
          <svg width={15} height={15} viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M4 9H17L13.5 5.5M20 15H7L10.5 18.5"
              stroke="#FFD400"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <span className="mt-0.5 text-[10px] tracking-wider text-[#FFD400]">{roleBadge}</span>
        </span>
      </button>
    );
  };

  // Movement pad dimensions: 2 square buttons (60x60px at scale 1.0, gap 6px)
  const movePos: MobileControlButtonPos =
    mode === 'detailed' ? profiles.detailed.positions.joystick : profiles.basic.positions.joystick;
  const moveBtnW = Math.round(TOUCH_MOVE_BTN_WIDTH_PX * joyScale);
  const moveBtnH = Math.round(TOUCH_MOVE_BTN_HEIGHT_PX * joyScale);
  const moveGap = Math.round(TOUCH_MOVE_BTN_GAP_PX * joyScale);
  const movePairVisW = moveBtnW * 2 + moveGap;
  const movePairVisH = moveBtnH;
  const movePairHitW = Math.max(96, Math.round(movePairVisW * TOUCH_HIT_AREA_SCALE));
  const movePairHitH = Math.max(48, Math.round(movePairVisH * TOUCH_HIT_AREA_SCALE));

  const joystickVisPx = Math.round(TOUCH_JOYSTICK_SIZE_PX * joyScale);
  const joystickKnobPx = Math.round(TOUCH_JOYSTICK_KNOB_PX * joyScale);
  const joystickHitPx = Math.max(96, Math.round(joystickVisPx * TOUCH_HIT_AREA_SCALE));

  const sliderVisW = Math.round(TOUCH_SLIDER_WIDTH_PX * joyScale);
  const sliderVisH = Math.round(TOUCH_SLIDER_HEIGHT_PX * joyScale);
  const sliderThumbPx = Math.round(TOUCH_SLIDER_THUMB_PX * joyScale);
  const sliderHitW = Math.round(sliderVisW * TOUCH_HIT_AREA_SCALE);
  const sliderHitH = Math.round(sliderVisH * TOUCH_HIT_AREA_SCALE);
  const moveHighlighted = isHighlighted('move');

  const showLeftSquareJump = separateJumpButton && jumpPlacement === 'left' && mode !== 'auto';
  const leftSquareJumpOffsetPct = activeProfile.handedness === 'left' ? -11 : 11;
  const leftSquareJumpPos: MobileControlButtonPos = {
    xPct: Math.max(5, Math.min(95, movePos.xPct + leftSquareJumpOffsetPct)),
    yPct: movePos.yPct,
  };

  const renderLeftClusterSquareJump = () => {
    if (!showLeftSquareJump) return null;
    const canJumpNow = humanGrounded && !isServeReady;
    const isPressed = Boolean(pressedButtons.jump);
    const isShaking = Boolean(deniedShake.jump);
    const pulsed = isHighlighted('jump');
    const hitW = Math.max(48, Math.round(moveBtnW * TOUCH_HIT_AREA_SCALE));
    const hitH = Math.max(48, Math.round(moveBtnH * TOUCH_HIT_AREA_SCALE));
    const bindProps = bindDirectHoldButton('jump', {
      valid: canJumpNow,
      onPress: () => onInput('jump', true),
      onRelease: () => onInput('jump', false),
    });

    return (
      <button
        key="jump-left-square"
        type="button"
        tabIndex={-1}
        data-testid="touch-btn-jump"
        data-hit-area="btn-jump"
        data-tutorial-highlight={pulsed ? 'true' : undefined}
        aria-label={MATCH_BUTTON_LABELS.JUMP}
        {...bindProps}
        className="sg-game-control pointer-events-auto absolute flex items-center justify-center bg-transparent p-0"
        style={{
          ...posStyle(leftSquareJumpPos, hitW, hitH),
          opacity: isPressed ? 1.0 : canJumpNow ? controlOpacity : 0.38,
          zIndex: isPressed ? 35 : 22,
        }}
      >
        <span
          key={isShaking ? `shake-${deniedShake.jump}` : 'idle'}
          data-touch-target="btn-jump"
          className={`font-anton pointer-events-none flex flex-col items-center justify-center rounded-md border-2 leading-none transition-transform duration-75 ${
            isShaking ? 'sg-denied-shake' : ''
          } ${pulsed ? 'animate-pulse ring-4 ring-[#FFD400]' : ''}`}
          style={{
            width: `${moveBtnW}px`,
            height: `${moveBtnH}px`,
            backgroundColor: '#EA580C',
            borderColor: '#FED7AA',
            color: '#FFFFFF',
            transform: isPressed ? 'scale(0.94)' : 'scale(1)',
            boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
          }}
        >
          <span
            className="leading-none"
            style={{ fontSize: `${Math.max(13, Math.round(moveBtnH * 0.34))}px` }}
          >
            ▲
          </span>
          <span className="mt-1 text-[10px] tracking-wider uppercase">
            {MATCH_BUTTON_LABELS.JUMP}
          </span>
        </span>
      </button>
    );
  };

  const renderMovementPad = () => {
    if (mode === 'auto') {
      return (
        <div
          data-testid="touch-auto-move-indicator"
          className="font-anton pointer-events-none absolute top-[18%] left-1/2 -translate-x-1/2 border-2 border-[var(--ui-ink)] bg-[var(--ui-ink)]/92 px-2.5 py-0.5 text-[10px] tracking-wider text-[var(--ui-accent)] ui-shadow-xs"
        >
          {MATCH_HUD_LABELS.AUTO_MOVE_ON}
        </div>
      );
    }

    if (movementStyle === 'joystick') {
      return (
        <div
          ref={movePadRef}
          data-testid="touch-joystick"
          data-hit-area="move-joystick-pad"
          onPointerDown={handleMoveDown}
          onPointerMove={handleMoveMove}
          onPointerUp={handleMoveEnd}
          onPointerCancel={handleMoveEnd}
          onLostPointerCapture={handleMoveEnd}
          className="sg-game-control pointer-events-auto absolute flex items-center justify-center"
          style={{
            ...posStyle(movePos, joystickHitPx, joystickHitPx),
            opacity: sliderActive ? 1.0 : controlOpacity,
          }}
          role="slider"
          aria-label="Horizontal movement joystick"
          aria-valuemin={-100}
          aria-valuemax={100}
          aria-valuenow={Math.round(currentMoveDirRef.current * currentMoveSpeedRef.current * 100)}
        >
          <div
            data-touch-target="move-joystick"
            className={`pointer-events-none relative flex items-center justify-between rounded-full border-2 px-3 ${
              moveHighlighted ? 'animate-pulse ring-4 ring-[#FFD400]' : ''
            }`}
            style={{
              width: `${joystickVisPx}px`,
              height: `${joystickVisPx}px`,
              backgroundColor: 'rgba(20, 16, 26, 0.82)',
              borderColor: 'rgba(226, 232, 240, 0.48)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.45)',
            }}
          >
            <span className="font-anton text-xs text-white/75">◀</span>
            <span className="font-anton text-xs text-white/75">▶</span>
            <div
              className="absolute top-1/2 left-1/2 flex items-center justify-center rounded-full border-2"
              style={{
                width: `${joystickKnobPx}px`,
                height: `${joystickKnobPx}px`,
                backgroundColor: sliderActive ? '#38BDF8' : '#E2E8F0',
                borderColor: '#14101A',
                color: '#14101A',
                transform: `translate(calc(-50% + ${Math.round(joystickKnob.x)}px), calc(-50% + ${Math.round(joystickKnob.y)}px))`,
              }}
            >
              <span className="font-anton text-xs">
                {moveDir === -1 ? '◀' : moveDir === 1 ? '▶' : '↔'}
              </span>
            </div>
          </div>
        </div>
      );
    }

    if (movementStyle === 'slider') {
      return (
        <div
          ref={movePadRef}
          data-testid="touch-joystick"
          data-hit-area="move-slider-pad"
          onPointerDown={handleMoveDown}
          onPointerMove={handleMoveMove}
          onPointerUp={handleMoveEnd}
          onPointerCancel={handleMoveEnd}
          onLostPointerCapture={handleMoveEnd}
          className="sg-game-control pointer-events-auto absolute flex items-center justify-center"
          style={{
            ...posStyle(movePos, sliderHitW, sliderHitH),
            opacity: sliderActive ? 1.0 : controlOpacity,
          }}
          role="slider"
          aria-label="Horizontal movement slider"
          aria-valuemin={-100}
          aria-valuemax={100}
          aria-valuenow={Math.round(currentMoveDirRef.current * currentMoveSpeedRef.current * 100)}
        >
          <div
            data-touch-target="move-slider"
            className={`pointer-events-none relative flex items-center justify-between rounded-md border-2 px-3 ${
              moveHighlighted ? 'animate-pulse ring-4 ring-[#FFD400]' : ''
            }`}
            style={{
              width: `${sliderVisW}px`,
              height: `${sliderVisH}px`,
              backgroundColor: 'rgba(20, 16, 26, 0.82)',
              borderColor: 'rgba(226, 232, 240, 0.48)',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
            }}
          >
            <span className="font-anton text-xs text-white/75">◀ {MATCH_BUTTON_LABELS.LEFT}</span>
            <span className="h-3 w-0.5 bg-white/30" />
            <span className="font-anton text-xs text-white/75">{MATCH_BUTTON_LABELS.RIGHT} ▶</span>

            <div
              className="absolute top-1/2 left-1/2 flex items-center justify-center rounded border-2 transition-colors duration-75"
              style={{
                width: `${sliderThumbPx}px`,
                height: `${Math.round(sliderVisH - 8)}px`,
                backgroundColor: sliderActive ? '#38BDF8' : '#E2E8F0',
                borderColor: '#14101A',
                color: '#14101A',
                transform: `translate(calc(-50% + ${Math.round(sliderKnobX)}px), -50%)`,
              }}
            >
              <span className="font-anton text-xs">
                {moveDir === -1 ? '◀' : moveDir === 1 ? '▶' : '↔'}
              </span>
            </div>
          </div>
        </div>
      );
    }

    // Default 2-Button Square Horizontal Layout: ◀ LEFT | ▶ RIGHT (60x60px squares, 6px gap)
    return (
      <div
        ref={movePadRef}
        data-testid="touch-joystick"
        data-hit-area="move-buttons-pad"
        onPointerDown={handleMoveDown}
        onPointerMove={handleMoveMove}
        onPointerUp={handleMoveEnd}
        onPointerCancel={handleMoveEnd}
        onLostPointerCapture={handleMoveEnd}
        className="sg-game-control pointer-events-auto absolute flex items-center justify-center"
        style={{
          ...posStyle(movePos, movePairHitW, movePairHitH),
          opacity: moveDir !== 0 ? 1.0 : controlOpacity,
        }}
        role="group"
        aria-label="Movement buttons LEFT and RIGHT"
      >
        <div
          data-touch-target="move-buttons"
          className={`pointer-events-none flex items-center ${
            moveHighlighted ? 'animate-pulse ring-4 ring-[#FFD400]' : ''
          }`}
          style={{
            width: `${movePairVisW}px`,
            height: `${movePairVisH}px`,
            gap: `${moveGap}px`,
          }}
        >
          <div
            data-testid="touch-move-left"
            data-active={moveDir === -1 ? 'true' : 'false'}
            className="font-anton flex h-full flex-1 flex-col items-center justify-center rounded-md border-2 transition-transform duration-75"
            style={{
              backgroundColor: moveDir === -1 ? '#38BDF8' : 'rgba(20, 16, 26, 0.82)',
              borderColor: moveDir === -1 ? '#FFFFFF' : 'rgba(226, 232, 240, 0.48)',
              color: moveDir === -1 ? '#14101A' : '#FFFFFF',
              transform: moveDir === -1 ? 'scale(0.95)' : 'scale(1)',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
            }}
          >
            <span
              className="leading-none"
              style={{ fontSize: `${Math.max(14, Math.round(moveBtnH * 0.34))}px` }}
            >
              ◀
            </span>
            <span
              className="mt-1 tracking-wider uppercase"
              style={{
                fontSize: `clamp(9.5px, ${Math.round(moveBtnH * 0.18)}px, 12px)`,
              }}
            >
              {MATCH_BUTTON_LABELS.LEFT}
            </span>
          </div>

          <div
            data-testid="touch-move-right"
            data-active={moveDir === 1 ? 'true' : 'false'}
            className="font-anton flex h-full flex-1 flex-col items-center justify-center rounded-md border-2 transition-transform duration-75"
            style={{
              backgroundColor: moveDir === 1 ? '#38BDF8' : 'rgba(20, 16, 26, 0.82)',
              borderColor: moveDir === 1 ? '#FFFFFF' : 'rgba(226, 232, 240, 0.48)',
              color: moveDir === 1 ? '#14101A' : '#FFFFFF',
              transform: moveDir === 1 ? 'scale(0.95)' : 'scale(1)',
              boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
            }}
          >
            <span
              className="leading-none"
              style={{ fontSize: `${Math.max(14, Math.round(moveBtnH * 0.34))}px` }}
            >
              ▶
            </span>
            <span
              className="mt-1 tracking-wider uppercase"
              style={{
                fontSize: `clamp(9.5px, ${Math.round(moveBtnH * 0.18)}px, 12px)`,
              }}
            >
              {MATCH_BUTTON_LABELS.RIGHT}
            </span>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div
      ref={rootRef}
      data-testid="touch-controls"
      data-control-mode={mode}
      data-movement-style={movementStyle}
      className="sg-safe-stage sg-game-control pointer-events-none z-20 overflow-hidden select-none"
      aria-label={`Touch controls (${mode})`}
    >
      {renderMovementPad()}
      {renderLeftClusterSquareJump()}

      {/* MODE 1: BASIC — 4-Button Right-Hand Thumb Arc (SPIKE/JUMP largest · RCV/FEINT · SLIDE · BLOCK) + Top-Left SKILL & SWITCH */}
      {mode === 'basic' && (
        <>
          {/* Arc Inner-Bottom: SLIDE (1-tap diving rescue) */}
          {renderCircleButton({
            id: 'slide',
            testId: 'touch-btn-slide',
            ariaLabel: MATCH_BUTTON_LABELS.SLIDE,
            pos: profiles.basic.positions.slide,
            visSize: Math.round(TOUCH_BASIC_SLIDE_SIZE_PX * btnScale),
            bg: '#1AA680',
            border: '#A7F3D0',
            textColor: '#FFFFFF',
            label: MATCH_BUTTON_LABELS.SLIDE,
            iconKind: 'slide',
            valid: !isServeReady && humanGrounded,
            highlightKey: 'slide',
            bindProps: bindDirectHoldButton('slide', {
              valid: !isServeReady && humanGrounded,
              onPress: () => onInput('slide', true),
              onRelease: () => onInput('slide', false),
            }),
          })}

          {/* Arc Middle-Left: RCV / SET / FEINT (Hold on ground = Receive Stance; Tap in air = Feint) */}
          {renderCircleButton({
            id: 'rcv',
            testId: 'touch-btn-rcv',
            ariaLabel: basicMiddleLabel,
            pos: profiles.basic.positions.rcv,
            visSize: Math.round(TOUCH_BASIC_RCV_SIZE_PX * btnScale),
            bg: basicMiddleBg,
            border: basicMiddleBorder,
            textColor: '#FFFFFF',
            label: basicMiddleLabel,
            iconKind: basicMiddleIcon,
            valid: true,
            brightGlow: humanReceiveStance || !humanGrounded,
            highlightKey: 'rcv',
            bindProps: bindDirectHoldButton('rcv', {
              valid: true,
              onPress: () => {
                const key = isServeReady ? 'spike' : 'rcv';
                onInput(key, true);
              },
              onRelease: () => {
                const key = isServeReady ? 'spike' : 'rcv';
                onInput(key, false);
              },
            }),
          })}

          {/* Arc Primary Bottom-Right (Largest): SPIKE / JUMP (Hold to charge jump -> Release to takeoff -> Tap in air to spike) */}
          {renderCircleButton({
            id: 'spike',
            testId: 'touch-btn-primary',
            ariaLabel: basicPrimaryLabel,
            pos: profiles.basic.positions.action,
            visSize: Math.round(TOUCH_BASIC_ACTION_SIZE_PX * btnScale),
            bg: basicPrimaryBg,
            border: basicPrimaryBorder,
            textColor: '#FFFFFF',
            label: basicPrimaryLabel,
            iconKind: basicPrimaryIcon,
            valid: true,
            chargeRatio: humanGrounded && humanJumpCharging ? humanJumpChargeRatio : 0,
            chargeBoom: humanGrounded && humanJumpCharging && humanJumpBoomZone,
            highlightKey: 'spike',
            bindProps: bindDirectHoldButton('spike', {
              valid: true,
              onPress: () => {
                if (isServeReady) {
                  onInput('rcv', true);
                  return;
                }
                primaryEmittedKeyRef.current = 'spike';
                onInput('spike', true);
              },
              onRelease: () => {
                if (isServeReady) {
                  onInput('rcv', false);
                  return;
                }
                onInput('spike', false);
              },
            }),
          })}

          {/* Arc Upper-Right: BLOCK (Auto-brightens when ball is on opponent side) */}
          {renderCircleButton({
            id: 'block',
            testId: 'touch-btn-block',
            ariaLabel: MATCH_BUTTON_LABELS.BLOCK,
            pos: profiles.basic.positions.block ?? { xPct: 91, yPct: 60 },
            visSize: Math.round(TOUCH_BASIC_BLOCK_SIZE_PX * btnScale),
            bg: blockContextActive ? '#D97706' : '#1E1B2E',
            border: blockContextActive ? '#FDE047' : 'rgba(253, 224, 71, 0.45)',
            textColor: '#FFFFFF',
            label: MATCH_BUTTON_LABELS.BLOCK,
            iconKind: 'block',
            valid: !isServeReady && isRally,
            brightGlow: blockContextActive,
            highlightKey: 'block',
            bindProps: bindDirectHoldButton('block', {
              valid: !isServeReady && isRally,
              onPress: () => onInput('block', true),
              onRelease: () => onInput('block', false),
            }),
          })}

          {renderDedicatedJumpButton(
            profiles.basic.positions.jump,
            Math.round(TOUCH_BASIC_JUMP_SIZE_PX * btnScale)
          )}

          {renderFixedTopLeftSkill(Math.round(TOUCH_BASIC_SKILL_SIZE_PX * btnScale))}
          {renderSwitchCharacterButton()}
        </>
      )}

      {/* MODE 2: DETAILED — 2-square movement + 4 right cluster buttons (SLIDE, RCV, SPIKE, BLOCK) + optional JUMP + Top-Left SKILL */}
      {mode === 'detailed' && (
        <>
          {renderCircleButton({
            id: 'slide',
            testId: 'touch-btn-slide',
            ariaLabel: MATCH_BUTTON_LABELS.SLIDE,
            pos: profiles.detailed.positions.slide,
            visSize: Math.round(TOUCH_DETAILED_SLIDE_SIZE_PX * btnScale),
            bg: '#1AA680',
            border: '#A7F3D0',
            textColor: '#FFFFFF',
            label: MATCH_BUTTON_LABELS.SLIDE,
            iconKind: 'slide',
            valid: !isServeReady && humanGrounded,
            highlightKey: 'slide',
            bindProps: bindDirectHoldButton('slide', {
              valid: !isServeReady && humanGrounded,
              onPress: () => onInput('slide', true),
              onRelease: () => onInput('slide', false),
            }),
          })}

          {renderCircleButton({
            id: 'rcv',
            testId: 'touch-btn-rcv',
            ariaLabel: detailedRcvLabel,
            pos: profiles.detailed.positions.rcv,
            visSize: Math.round(TOUCH_DETAILED_RCV_SIZE_PX * btnScale),
            bg: isTouch2Set ? '#0369A1' : '#14101A',
            border: isServeReady ? '#22D3EE' : isTouch2Set ? '#7DD3FC' : '#38BDF8',
            textColor: '#FFFFFF',
            label: detailedRcvLabel,
            iconKind: detailedRcvIcon,
            valid: true,
            highlightKey: 'rcv',
            bindProps: bindDirectHoldButton('rcv', {
              valid: true,
              onPress: () => onInput('rcv', true),
              onRelease: () => onInput('rcv', false),
            }),
          })}

          {renderCircleButton({
            id: 'spike',
            testId: 'touch-btn-primary',
            ariaLabel: isServeReady ? MATCH_BUTTON_LABELS.FLOAT : MATCH_BUTTON_LABELS.SPIKE,
            pos: profiles.detailed.positions.spike,
            visSize: Math.round(TOUCH_DETAILED_SPIKE_SIZE_PX * btnScale),
            bg: '#1E6BFF',
            border: '#93C5FD',
            textColor: '#FFFFFF',
            label: isServeReady ? MATCH_BUTTON_LABELS.FLOAT : MATCH_BUTTON_LABELS.SPIKE,
            iconKind: isServeReady ? 'float' : 'spike',
            valid: true,
            highlightKey: 'spike',
            bindProps: bindDirectHoldButton('spike', {
              valid: true,
              onPress: () => onInput('spike', true),
              onRelease: () => onInput('spike', false),
            }),
          })}

          {renderCircleButton({
            id: 'block',
            testId: 'touch-btn-block',
            ariaLabel: MATCH_BUTTON_LABELS.BLOCK,
            pos: profiles.detailed.positions.block,
            visSize: Math.round(TOUCH_DETAILED_BLOCK_SIZE_PX * btnScale),
            bg: '#D97706',
            border: '#FDE047',
            textColor: '#FFFFFF',
            label: MATCH_BUTTON_LABELS.BLOCK,
            iconKind: 'block',
            valid: !isHumanServing && humanNearNet && isRally,
            highlightKey: 'block',
            bindProps: bindDirectHoldButton('block', {
              valid: !isHumanServing && humanNearNet && isRally,
              onPress: () => onInput('block', true),
              onRelease: () => onInput('block', false),
            }),
          })}

          {renderDedicatedJumpButton(
            profiles.detailed.positions.jump,
            Math.round(TOUCH_BASIC_JUMP_SIZE_PX * btnScale)
          )}

          {renderFixedTopLeftSkill(Math.round(TOUCH_DETAILED_SKILL_SIZE_PX * btnScale))}
          {renderSwitchCharacterButton()}
        </>
      )}

      {/* MODE 3: AUTO — Auto horizontal intercept; Left: SLIDE & SHORT; Right: RCV/BLOCK & DEEP/FLOAT; optional JUMP; Top-Left: SKILL */}
      {mode === 'auto' && (
        <>
          {renderCircleButton({
            id: 'slide',
            testId: 'touch-btn-slide',
            ariaLabel: MATCH_BUTTON_LABELS.SLIDE,
            pos: profiles.auto.positions.slide,
            visSize: Math.round(TOUCH_AUTO_BTN_SIZE_PX * btnScale),
            bg: '#1AA680',
            border: '#A7F3D0',
            textColor: '#FFFFFF',
            label: MATCH_BUTTON_LABELS.SLIDE,
            iconKind: 'slide',
            valid: !isServeReady && humanGrounded,
            highlightKey: 'slide',
            bindProps: bindDirectHoldButton('slide', {
              valid: !isServeReady && humanGrounded,
              onPress: () => onInput('slide', true),
              onRelease: () => onInput('slide', false),
            }),
          })}

          {renderCircleButton({
            id: 'short_spike',
            testId: 'touch-btn-short-spike',
            ariaLabel: MATCH_BUTTON_LABELS.SHORT,
            pos: profiles.auto.positions.short_spike,
            visSize: Math.round(TOUCH_AUTO_BTN_SIZE_PX * btnScale),
            bg: '#2563EB',
            border: '#93C5FD',
            textColor: '#FFFFFF',
            label: MATCH_BUTTON_LABELS.SHORT,
            iconKind: 'short',
            valid: !isServeReady,
            highlightKey: 'short_spike',
            bindProps: bindDirectHoldButton('short_spike', {
              valid: !isServeReady,
              onPress: () => onInput('short_spike', true),
              onRelease: () => onInput('short_spike', false),
            }),
          })}

          {renderCircleButton({
            id: 'rcv',
            testId: 'touch-btn-rcv',
            ariaLabel: autoRcvLabel,
            pos: profiles.auto.positions.rcv,
            visSize: Math.round(TOUCH_AUTO_BTN_SIZE_PX * btnScale),
            bg: autoRcvBg,
            border: autoRcvBorder,
            textColor: '#FFFFFF',
            label: autoRcvLabel,
            iconKind: autoRcvIcon,
            valid: true,
            highlightKey: 'rcv',
            highlightSecondaryKey: shouldAutoBlockOnRcv ? 'block' : undefined,
            bindProps: bindDirectHoldButton('rcv', {
              valid: true,
              onPress: () => {
                const key = shouldAutoBlockOnRcv ? 'block' : 'rcv';
                primaryEmittedKeyRef.current = key === 'block' ? 'block' : 'spike';
                onInput(key, true);
              },
              onRelease: () => {
                const key = primaryEmittedKeyRef.current === 'block' ? 'block' : 'rcv';
                onInput(key, false);
              },
            }),
          })}

          {renderCircleButton({
            id: 'long_spike',
            testId: 'touch-btn-primary',
            ariaLabel: isServeReady ? MATCH_BUTTON_LABELS.FLOAT : MATCH_BUTTON_LABELS.DEEP,
            pos: profiles.auto.positions.long_spike,
            visSize: Math.round(TOUCH_AUTO_BTN_SIZE_PX * btnScale),
            bg: '#1E6BFF',
            border: '#93C5FD',
            textColor: '#FFFFFF',
            label: isServeReady ? MATCH_BUTTON_LABELS.FLOAT : MATCH_BUTTON_LABELS.DEEP,
            iconKind: isServeReady ? 'float' : 'deep',
            valid: true,
            highlightKey: 'long_spike',
            bindProps: bindDirectHoldButton('long_spike', {
              valid: true,
              onPress: () => onInput('long_spike', true),
              onRelease: () => onInput('long_spike', false),
            }),
          })}

          {renderDedicatedJumpButton(
            profiles.auto.positions.jump,
            Math.round(TOUCH_BASIC_JUMP_SIZE_PX * btnScale)
          )}

          {renderFixedTopLeftSkill(Math.round(TOUCH_AUTO_SKILL_SIZE_PX * btnScale))}
          {renderSwitchCharacterButton()}
        </>
      )}
    </div>
  );
}

/**
 * 3-Step Quick Onboarding Overlay shown the first time touch controls are enabled
 * (or when "Touch Guide" is tapped in Settings / Pause menu).
 */
export function TouchOnboardingModal({
  isOpen,
  onDismiss,
}: {
  isOpen: boolean;
  onDismiss: () => void;
}) {
  const [step, setStep] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    if (isOpen) {
      setStep(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const stepTitle =
    step === 0
      ? '1. Three Touch Control Modes'
      : step === 1
        ? '2. Serve · Receive · Slide · Block'
        : '3. Integrated Jump + Spike & Skill';

  return (
    <MangaModal
      isOpen={isOpen}
      onClose={onDismiss}
      testId="touch-onboarding-modal"
      ariaLabel="Touch Controls Quick Guide"
      zIndexClass="z-[85]"
      maxWidthClass="max-w-lg"
      showHazard
      kicker={`TOUCH GUIDE · STEP ${step + 1}/3`}
      title={stepTitle}
      headerBadge={
        <MangaButton
          type="button"
          data-testid="btn-skip-touch-onboarding"
          size="xs"
          shadow="none"
          variant="soft"
          onClick={onDismiss}
        >
          SKIP
        </MangaButton>
      }
      footer={
        <div className="flex w-full items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            {([0, 1, 2] as const).map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => setStep(idx)}
                aria-label={`Step ${idx + 1}`}
                className={`h-2.5 cursor-pointer border border-[var(--ui-ink)] transition-all ${
                  step === idx
                    ? 'w-6 bg-[var(--ui-accent)]'
                    : 'w-2.5 bg-[var(--ui-surface-soft)] hover:bg-[var(--ui-bg)]'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {step > 0 && (
              <MangaButton
                type="button"
                size="sm"
                shadow="xs"
                variant="white"
                onClick={() => setStep((prev) => (prev - 1) as 0 | 1 | 2)}
              >
                ← BACK
              </MangaButton>
            )}
            {step < 2 ? (
              <MangaButton
                type="button"
                data-testid="btn-next-touch-onboarding"
                size="sm"
                shadow="xs"
                variant="cobalt"
                onClick={() => setStep((prev) => (prev + 1) as 0 | 1 | 2)}
              >
                NEXT ▸
              </MangaButton>
            ) : (
              <MangaButton
                type="button"
                data-testid="btn-finish-touch-onboarding"
                size="sm"
                shadow="xs"
                variant="primary"
                font="anton"
                onClick={onDismiss}
              >
                PLAY NOW ✓
              </MangaButton>
            )}
          </div>
        </div>
      }
    >
      <div className="flex min-h-[146px] flex-col items-center justify-center border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-3.5 text-center">
        {step === 0 && (
          <div className="flex flex-col items-center gap-2.5 text-xs leading-relaxed text-[var(--ui-ink)]">
            <div className="grid w-full grid-cols-3 gap-2 text-left text-[11px]">
              <div className="border-2 border-[var(--ui-ink)] bg-white p-2 ui-shadow-xs">
                <div className="font-anton text-[var(--ui-danger)] uppercase">BASIC</div>
                <div className="font-semibold text-[var(--ui-muted)]">
                  ◀ LEFT | ▶ RIGHT + 3 horizontal buttons (SLIDE, RCV/SET, SPIKE/BLOCK/SERVE)
                </div>
              </div>
              <div className="border-2 border-[var(--ui-ink)] bg-white p-2 ui-shadow-xs">
                <div className="font-anton text-[var(--ui-primary)] uppercase">DETAILED</div>
                <div className="font-semibold text-[var(--ui-muted)]">
                  ◀ LEFT | ▶ RIGHT + 4 dedicated buttons (SLIDE, RCV, SPIKE, BLOCK)
                </div>
              </div>
              <div className="border-2 border-[var(--ui-ink)] bg-white p-2 ui-shadow-xs">
                <div className="font-anton text-[var(--ui-equipped)] uppercase">AUTO</div>
                <div className="font-semibold text-[var(--ui-muted)]">
                  Auto-positioning; Left SLIDE/SHORT · Right RCV/DEEP
                </div>
              </div>
            </div>
            <p className="max-w-md font-semibold text-[var(--ui-muted)]">
              All buttons respond immediately on tap and hold with zero overlap.
            </p>
          </div>
        )}

        {step === 1 && (
          <div className="flex flex-col items-center gap-2.5 text-xs leading-relaxed text-[var(--ui-ink)]">
            <div className="flex flex-wrap justify-center gap-1.5">
              <MangaTag variant="dark" size="sm">
                Tap SERVE = Normal · Hold SERVE = Power Jump
              </MangaTag>
              <MangaTag variant="primary" size="sm">
                FLOAT = Swerving Jump Float
              </MangaTag>
              <MangaTag variant="equipped" size="sm">
                SLIDE = Diving Save (0 Shield Drain)
              </MangaTag>
            </div>
            <p className="max-w-md font-semibold text-[var(--ui-muted)]">
              In Basic mode, the 3 horizontal right buttons switch context in-place between{' '}
              <strong className="text-[var(--ui-ink)]">SERVE</strong>,{' '}
              <strong className="text-[var(--ui-ink)]">SPIKE</strong>, and{' '}
              <strong className="text-[var(--ui-ink)]">BLOCK</strong>.
            </p>
          </div>
        )}

        {step === 2 && (
          <div className="flex flex-col items-center gap-2.5 text-xs leading-relaxed text-[var(--ui-ink)]">
            <p className="max-w-md font-semibold text-[var(--ui-ink)]">
              Tap <strong className="text-[var(--ui-primary)]">SPIKE</strong> once to jump, then tap{' '}
              <strong className="text-[var(--ui-primary)]">SPIKE</strong> again in mid-air to smash!
              You can also enable an optional separate <strong>▲ JUMP</strong> button in Settings.
            </p>
            <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-claim-bg)] px-3 py-1.5 font-bold text-[var(--ui-ink)]">
              The top-left <strong>SKILL</strong> button appears whenever your player has an active
              skill or stance switch!
            </div>
          </div>
        )}
      </div>
    </MangaModal>
  );
}
