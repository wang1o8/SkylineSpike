import { useRef, useState, type PointerEvent } from 'react';
import { MATCH_BUTTON_LABELS, MATCH_HUD_LABELS } from '../game/labels.en';
import {
  MOBILE_PRESET_LABELS,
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
  TOUCH_JOYSTICK_KNOB_PX,
  TOUCH_JOYSTICK_SIZE_PX,
  TOUCH_MODE_LABELS,
  TOUCH_MOVEMENT_STYLE_LABELS,
  TOUCH_MOVE_BTN_GAP_PX,
  TOUCH_MOVE_BTN_HEIGHT_PX,
  TOUCH_MOVE_BTN_WIDTH_PX,
  TOUCH_SLIDER_HEIGHT_PX,
  TOUCH_SLIDER_THUMB_PX,
  TOUCH_SLIDER_WIDTH_PX,
  applyModeHandednessSwitch,
  applyModePreset,
  clampMobileButtonPos,
  getActiveTouchControlMode,
  getModeProfiles,
  resetMobileLayoutToDefault,
  switchTouchControlMode,
  syncTopLevelFromActiveMode,
} from '../game/mobileControls';
import type {
  AutoControlSlotId,
  BasicControlSlotId,
  DetailedControlSlotId,
  MobileControlButtonPos,
  MobileControlPresetId,
  MobileControlSettings,
  TouchControlMode,
  TouchJumpPlacement,
  TouchMovementStyle,
} from '../game/types';
import { MangaButton, MangaSectionLabel, MangaTag } from './ui';

export interface MobileLayoutEditorProps {
  isOpen?: boolean;
  settings: MobileControlSettings;
  separateJumpButton?: boolean;
  onUpdate?: (next: MobileControlSettings) => void;
  onSave?: (next: MobileControlSettings) => void;
  onUpdateSeparateJumpButton?: (enabled: boolean) => void;
  onClose: () => void;
}

type ActiveSlotId = BasicControlSlotId | DetailedControlSlotId | AutoControlSlotId;

interface HandleMeta {
  slot: ActiveSlotId;
  kind: 'move' | 'circle' | 'square';
  label: string;
  sizePx: number;
  bg: string;
  border: string;
  textColor: string;
  fixed?: boolean;
}

const BASIC_HANDLES: readonly HandleMeta[] = [
  {
    slot: 'joystick',
    kind: 'move',
    label: '◀ LEFT | ▶ RIGHT',
    sizePx: TOUCH_MOVE_BTN_HEIGHT_PX,
    bg: 'rgba(20, 16, 26, 0.85)',
    border: 'rgba(226, 232, 240, 0.55)',
    textColor: '#FFFFFF',
  },
  {
    slot: 'slide',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SLIDE,
    sizePx: TOUCH_BASIC_SLIDE_SIZE_PX,
    bg: '#1AA680',
    border: '#A7F3D0',
    textColor: '#FFFFFF',
  },
  {
    slot: 'rcv',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.RCV,
    sizePx: TOUCH_BASIC_RCV_SIZE_PX,
    bg: '#14101A',
    border: '#38BDF8',
    textColor: '#FFFFFF',
  },
  {
    slot: 'action',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SPIKE,
    sizePx: TOUCH_BASIC_ACTION_SIZE_PX,
    bg: '#1E6BFF',
    border: '#93C5FD',
    textColor: '#FFFFFF',
  },
  {
    slot: 'block',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.BLOCK,
    sizePx: TOUCH_BASIC_BLOCK_SIZE_PX,
    bg: '#D97706',
    border: '#FDE047',
    textColor: '#FFFFFF',
  },
  {
    slot: 'jump',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.JUMP,
    sizePx: TOUCH_BASIC_JUMP_SIZE_PX,
    bg: '#EA580C',
    border: '#FED7AA',
    textColor: '#FFFFFF',
  },
  {
    slot: 'skill',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SKILL,
    sizePx: TOUCH_BASIC_SKILL_SIZE_PX,
    bg: '#14101A',
    border: '#FFD400',
    textColor: '#FFFFFF',
    fixed: true,
  },
];

const DETAILED_HANDLES: readonly HandleMeta[] = [
  {
    slot: 'joystick',
    kind: 'move',
    label: '◀ LEFT | ▶ RIGHT',
    sizePx: TOUCH_MOVE_BTN_HEIGHT_PX,
    bg: 'rgba(20, 16, 26, 0.85)',
    border: 'rgba(226, 232, 240, 0.55)',
    textColor: '#FFFFFF',
  },
  {
    slot: 'slide',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SLIDE,
    sizePx: TOUCH_DETAILED_SLIDE_SIZE_PX,
    bg: '#1AA680',
    border: '#A7F3D0',
    textColor: '#FFFFFF',
  },
  {
    slot: 'rcv',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.RCV,
    sizePx: TOUCH_DETAILED_RCV_SIZE_PX,
    bg: '#14101A',
    border: '#38BDF8',
    textColor: '#FFFFFF',
  },
  {
    slot: 'spike',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SPIKE,
    sizePx: TOUCH_DETAILED_SPIKE_SIZE_PX,
    bg: '#1E6BFF',
    border: '#93C5FD',
    textColor: '#FFFFFF',
  },
  {
    slot: 'block',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.BLOCK,
    sizePx: TOUCH_DETAILED_BLOCK_SIZE_PX,
    bg: '#D97706',
    border: '#FDE047',
    textColor: '#FFFFFF',
  },
  {
    slot: 'jump',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.JUMP,
    sizePx: TOUCH_BASIC_JUMP_SIZE_PX,
    bg: '#EA580C',
    border: '#FED7AA',
    textColor: '#FFFFFF',
  },
  {
    slot: 'skill',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SKILL,
    sizePx: TOUCH_DETAILED_SKILL_SIZE_PX,
    bg: '#14101A',
    border: '#FFD400',
    textColor: '#FFFFFF',
    fixed: true,
  },
];

const AUTO_HANDLES: readonly HandleMeta[] = [
  {
    slot: 'slide',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SLIDE,
    sizePx: TOUCH_AUTO_BTN_SIZE_PX,
    bg: '#1AA680',
    border: '#A7F3D0',
    textColor: '#FFFFFF',
  },
  {
    slot: 'short_spike',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SHORT,
    sizePx: TOUCH_AUTO_BTN_SIZE_PX,
    bg: '#2563EB',
    border: '#93C5FD',
    textColor: '#FFFFFF',
  },
  {
    slot: 'rcv',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.RCV,
    sizePx: TOUCH_AUTO_BTN_SIZE_PX,
    bg: '#14101A',
    border: '#38BDF8',
    textColor: '#FFFFFF',
  },
  {
    slot: 'long_spike',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.DEEP,
    sizePx: TOUCH_AUTO_BTN_SIZE_PX,
    bg: '#1E6BFF',
    border: '#93C5FD',
    textColor: '#FFFFFF',
  },
  {
    slot: 'jump',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.JUMP,
    sizePx: TOUCH_BASIC_JUMP_SIZE_PX,
    bg: '#EA580C',
    border: '#FED7AA',
    textColor: '#FFFFFF',
  },
  {
    slot: 'skill',
    kind: 'circle',
    label: MATCH_BUTTON_LABELS.SKILL,
    sizePx: TOUCH_AUTO_SKILL_SIZE_PX,
    bg: '#14101A',
    border: '#FFD400',
    textColor: '#FFFFFF',
    fixed: true,
  },
];

export function MobileLayoutEditor({
  isOpen = true,
  settings,
  separateJumpButton = false,
  onUpdate,
  onSave,
  onUpdateSeparateJumpButton,
  onClose,
}: MobileLayoutEditorProps) {
  const emitUpdate = (next: MobileControlSettings) => {
    onUpdate?.(next);
    onSave?.(next);
  };
  const stageRef = useRef<HTMLDivElement | null>(null);
  const [draggingSlot, setDraggingSlot] = useState<ActiveSlotId | null>(null);
  const [selectedSlot, setSelectedSlot] = useState<ActiveSlotId>('action');
  const [panelCollapsed, setPanelCollapsed] = useState(false);

  if (!isOpen) return null;

  const mode = getActiveTouchControlMode(settings);
  const profiles = getModeProfiles(settings);
  const activeProfile =
    mode === 'detailed' ? profiles.detailed : mode === 'auto' ? profiles.auto : profiles.basic;
  const movementStyle: TouchMovementStyle = settings.movementStyle ?? 'buttons';
  const jumpPlacement: TouchJumpPlacement = settings.jumpPlacement ?? 'right';
  const showLeftSquareJump = separateJumpButton && jumpPlacement === 'left' && mode !== 'auto';

  const handles = (
    mode === 'detailed' ? DETAILED_HANDLES : mode === 'auto' ? AUTO_HANDLES : BASIC_HANDLES
  ).filter((h) => (h.slot === 'jump' ? separateJumpButton && !showLeftSquareJump : true));

  const getSlotPos = (slot: ActiveSlotId): MobileControlButtonPos => {
    if (slot === 'skill') {
      return activeProfile.handedness === 'left' ? { xPct: 92, yPct: 24 } : { xPct: 8, yPct: 24 };
    }
    if (mode === 'detailed') {
      return (
        profiles.detailed.positions[slot as DetailedControlSlotId] ??
        profiles.detailed.positions.spike
      );
    }
    if (mode === 'auto') {
      return (
        profiles.auto.positions[slot as AutoControlSlotId] ?? profiles.auto.positions.long_spike
      );
    }
    return profiles.basic.positions[slot as BasicControlSlotId] ?? profiles.basic.positions.action;
  };

  const updateActiveSlotPosition = (slot: ActiveSlotId, clientX: number, clientY: number) => {
    if (slot === 'skill') return; // Fixed Top-Left
    const stage = stageRef.current;
    if (!stage) return;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const rawX = ((clientX - rect.left) / rect.width) * 100;
    const rawY = ((clientY - rect.top) / rect.height) * 100;
    const clamped = clampMobileButtonPos({ xPct: rawX, yPct: rawY });

    const nextProfiles =
      mode === 'detailed'
        ? {
            ...profiles,
            detailed: {
              ...profiles.detailed,
              preset: 'custom' as const,
              positions: {
                ...profiles.detailed.positions,
                [slot as DetailedControlSlotId]: clamped,
              },
            },
          }
        : mode === 'auto'
          ? {
              ...profiles,
              auto: {
                ...profiles.auto,
                preset: 'custom' as const,
                positions: {
                  ...profiles.auto.positions,
                  [slot as AutoControlSlotId]: clamped,
                },
              },
            }
          : {
              ...profiles,
              basic: {
                ...profiles.basic,
                preset: 'custom' as const,
                positions: {
                  ...profiles.basic.positions,
                  [slot as BasicControlSlotId]: clamped,
                },
              },
            };

    emitUpdate(
      syncTopLevelFromActiveMode({
        ...settings,
        modeProfiles: nextProfiles,
      })
    );
  };

  const patchActiveProfile = (
    patch: Partial<{
      opacity: number;
      buttonScale: number;
      joystickSize: number;
    }>
  ) => {
    const nextProfiles =
      mode === 'detailed'
        ? {
            ...profiles,
            detailed: { ...profiles.detailed, ...patch },
          }
        : mode === 'auto'
          ? {
              ...profiles,
              auto: { ...profiles.auto, ...patch },
            }
          : {
              ...profiles,
              basic: { ...profiles.basic, ...patch },
            };

    emitUpdate(
      syncTopLevelFromActiveMode({
        ...settings,
        modeProfiles: nextProfiles,
      })
    );
  };

  const handleApplyPreset = (presetId: Exclude<MobileControlPresetId, 'custom'>) => {
    const nextProfiles =
      mode === 'detailed'
        ? {
            ...profiles,
            detailed: applyModePreset('detailed', profiles.detailed, presetId),
          }
        : mode === 'auto'
          ? {
              ...profiles,
              auto: applyModePreset('auto', profiles.auto, presetId),
            }
          : {
              ...profiles,
              basic: applyModePreset('basic', profiles.basic, presetId),
            };

    emitUpdate(
      syncTopLevelFromActiveMode({
        ...settings,
        modeProfiles: nextProfiles,
      })
    );
  };

  const handleFlipHandedness = () => {
    const nextHandedness: 'right' | 'left' = activeProfile.handedness === 'left' ? 'right' : 'left';
    const nextProfiles =
      mode === 'detailed'
        ? {
            ...profiles,
            detailed: applyModeHandednessSwitch('detailed', profiles.detailed, nextHandedness),
          }
        : mode === 'auto'
          ? {
              ...profiles,
              auto: applyModeHandednessSwitch('auto', profiles.auto, nextHandedness),
            }
          : {
              ...profiles,
              basic: applyModeHandednessSwitch('basic', profiles.basic, nextHandedness),
            };

    emitUpdate(
      syncTopLevelFromActiveMode({
        ...settings,
        modeProfiles: nextProfiles,
      })
    );
  };

  const handlePointerDown = (slot: ActiveSlotId) => (e: PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedSlot(slot);
    if (slot === 'skill') return;
    setDraggingSlot(slot);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    updateActiveSlotPosition(slot, e.clientX, e.clientY);
  };

  const handlePointerMove = (slot: ActiveSlotId) => (e: PointerEvent<HTMLDivElement>) => {
    if (draggingSlot !== slot) return;
    e.preventDefault();
    updateActiveSlotPosition(slot, e.clientX, e.clientY);
  };

  const handlePointerEnd = (slot: ActiveSlotId) => (e: PointerEvent<HTMLDivElement>) => {
    if (draggingSlot !== slot) return;
    e.preventDefault();
    setDraggingSlot(null);
  };

  return (
    <div
      data-testid="mobile-layout-editor"
      role="dialog"
      aria-modal="true"
      aria-label="Touch Controls Custom Layout Editor"
      className="pointer-events-auto fixed inset-0 z-50 flex flex-col bg-[#14101A]/90 select-none backdrop-blur-xs"
    >
      {/* Top Action Bar */}
      <div className="relative z-40 flex shrink-0 flex-wrap items-center justify-between gap-2 border-b-2 border-[var(--ui-ink)] bg-[var(--ui-ink)] px-3 py-2 text-white">
        <div className="flex flex-wrap items-center gap-2">
          <MangaTag variant="yellow" size="xs" skew>
            TOUCH LAYOUT
          </MangaTag>
          <span className="font-anton text-xs tracking-wider text-white uppercase sm:text-sm">
            {TOUCH_MODE_LABELS[mode]} · Drag controls to customize
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Quick Mode Switcher inside Editor */}
          <div className="flex items-center border-2 border-[var(--ui-ink)] bg-[#231B2E]">
            {(['basic', 'detailed', 'auto'] as TouchControlMode[]).map((m) => {
              const active = mode === m;
              return (
                <button
                  key={m}
                  type="button"
                  data-testid={`editor-mode-${m}`}
                  onClick={() => {
                    emitUpdate(switchTouchControlMode(settings, m));
                    setSelectedSlot(
                      m === 'detailed' ? 'spike' : m === 'auto' ? 'long_spike' : 'action'
                    );
                  }}
                  className={`cursor-pointer px-2 py-1 font-anton text-[10px] tracking-wider uppercase transition-colors ${
                    active
                      ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                      : 'text-white/75 hover:text-white'
                  }`}
                >
                  {TOUCH_MODE_LABELS[m]}
                </button>
              );
            })}
          </div>

          <MangaButton
            type="button"
            size="xs"
            shadow="none"
            variant="soft"
            onClick={() => setPanelCollapsed((v) => !v)}
          >
            {panelCollapsed ? 'Show Options' : 'Hide Options'}
          </MangaButton>
          <MangaButton
            type="button"
            data-testid="btn-reset-mobile-layout"
            size="xs"
            shadow="none"
            variant="danger"
            onClick={() => emitUpdate(resetMobileLayoutToDefault(settings))}
          >
            Reset Default
          </MangaButton>
          <MangaButton
            type="button"
            data-testid="btn-save-mobile-layout"
            size="xs"
            shadow="xs"
            variant="primary"
            font="anton"
            onClick={() => {
              emitUpdate(settings);
              onClose();
            }}
          >
            DONE &amp; SAVE ✓
          </MangaButton>
        </div>
      </div>

      {/* Interactive Safe-Area Drag Stage */}
      <div
        ref={stageRef}
        className="sg-safe-stage z-10 overflow-hidden border-2 border-dashed border-[var(--ui-sky)]/50 bg-[#1B1526]/70"
      >
        {/* Alignment Grid */}
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'linear-gradient(to right, rgba(255,255,255,0.22) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.22) 1px, transparent 1px)',
            backgroundSize: '10% 10%',
          }}
        />

        {/* Top Broadcast HUD Keep-Out Zone Preview */}
        <div className="pointer-events-none absolute inset-x-3 top-2 flex h-[17%] items-center justify-center border-2 border-dashed border-[var(--ui-accent)]/45 bg-[#14101A]/75 text-[11px] font-bold text-[var(--ui-accent)]">
          Top HUD Zone (Scoreboard · Shield · Ball Speed · Pause)
        </div>

        {/* Center Court Sightline Zone */}
        <div className="pointer-events-none absolute top-[24%] left-[26%] flex h-[54%] w-[48%] items-center justify-center border-2 border-dashed border-white/20 bg-white/[0.03] text-center text-[11px] font-bold text-white/45">
          Center Court View (Keep clear of thumb buttons)
        </div>

        {/* Auto-Move Indicator in Auto Mode */}
        {mode === 'auto' && (
          <div className="font-anton pointer-events-none absolute top-[20%] left-1/2 -translate-x-1/2 border-2 border-[var(--ui-ink)] bg-[var(--ui-ink)] px-3 py-0.5 text-[10px] tracking-wider text-[var(--ui-accent)] ui-shadow-xs">
            {MATCH_HUD_LABELS.AUTO_MOVE_ON}
          </div>
        )}

        {/* Collapsible Settings Card */}
        {!panelCollapsed && (
          <div className="pointer-events-auto absolute top-[21%] left-1/2 z-10 w-[min(94%,540px)] -translate-x-1/2 border-2 border-[var(--ui-ink)] bg-[var(--ui-surface)] p-2.5 text-[var(--ui-ink)] ui-shadow-sm">
            <MangaSectionLabel
              variant="dark-bar"
              right={
                <MangaTag variant="yellow" size="xs">
                  {MOBILE_PRESET_LABELS[activeProfile.preset]}
                </MangaTag>
              }
            >
              Layout Options: {TOUCH_MODE_LABELS[mode]}
            </MangaSectionLabel>

            {/* Presets + Handedness */}
            <div className="mt-2 flex flex-wrap items-center gap-1.5">
              {(['standard_right', 'left_handed', 'compact_pro'] as const).map((presetId) => {
                const active = activeProfile.preset === presetId;
                return (
                  <button
                    key={presetId}
                    type="button"
                    onClick={() => handleApplyPreset(presetId)}
                    className={`cursor-pointer border-2 border-[var(--ui-ink)] px-2.5 py-1 text-[11px] font-extrabold transition-colors ${
                      active
                        ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)] ui-shadow-xs'
                        : 'bg-[var(--ui-surface-soft)] text-[var(--ui-ink)] hover:bg-[var(--ui-bg)]'
                    }`}
                  >
                    {MOBILE_PRESET_LABELS[presetId]}
                  </button>
                );
              })}
              <button
                type="button"
                onClick={handleFlipHandedness}
                className="ml-auto cursor-pointer border-2 border-[var(--ui-ink)] bg-[var(--ui-primary)] px-2.5 py-1 text-[11px] font-extrabold text-white"
              >
                Mirror Left/Right ({activeProfile.handedness === 'left' ? 'Left-Handed' : 'Right-Handed'})
              </button>
            </div>

            {/* Movement Type (2-Button / Joystick / Slider) & Optional Separate Jump */}
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <div className="border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-1.5">
                <div className="text-[10px] font-extrabold text-[var(--ui-muted)] uppercase">
                  Movement Type
                </div>
                <div className="mt-1 grid grid-cols-3 gap-1">
                  {(['buttons', 'joystick', 'slider'] as TouchMovementStyle[]).map((st) => {
                    const active = movementStyle === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() =>
                          emitUpdate({
                            ...settings,
                            movementStyle: st,
                          })
                        }
                        className={`cursor-pointer border border-[var(--ui-ink)] px-1.5 py-1 text-[10px] font-extrabold ${
                          active
                            ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                            : 'bg-white text-[var(--ui-muted)]'
                        }`}
                      >
                        {st === 'buttons' ? '2-Button' : st === 'joystick' ? 'Joystick' : 'Slider'}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-col justify-between border-2 border-[var(--ui-ink)] bg-[var(--ui-surface-soft)] p-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-extrabold text-[var(--ui-ink)] uppercase">
                      Separate Jump Button (▲ JUMP)
                    </div>
                    <div className="text-[9px] font-semibold text-[var(--ui-muted)]">
                      Default OFF (Jump integrated into SPIKE)
                    </div>
                  </div>
                  {onUpdateSeparateJumpButton && (
                    <MangaButton
                      type="button"
                      size="xs"
                      shadow="none"
                      variant={separateJumpButton ? 'primary' : 'soft'}
                      onClick={() => onUpdateSeparateJumpButton(!separateJumpButton)}
                    >
                      {separateJumpButton ? 'ON' : 'OFF'}
                    </MangaButton>
                  )}
                </div>

                {separateJumpButton && mode !== 'auto' && (
                  <div className="mt-1 flex items-center justify-between gap-1 border-t border-[var(--ui-ink)]/15 pt-1">
                    <span className="text-[9px] font-bold text-[var(--ui-muted)]">
                      JUMP Placement:
                    </span>
                    <div className="flex gap-1">
                      {(['right', 'left'] as TouchJumpPlacement[]).map((place) => (
                        <button
                          key={place}
                          type="button"
                          onClick={() =>
                            emitUpdate({
                              ...settings,
                              jumpPlacement: place,
                            })
                          }
                          className={`cursor-pointer border border-[var(--ui-ink)] px-1.5 py-0.5 text-[9px] font-extrabold ${
                            jumpPlacement === place
                              ? 'bg-[var(--ui-accent)] text-[var(--ui-ink)]'
                              : 'bg-white text-[var(--ui-muted)]'
                          }`}
                        >
                          {place === 'right' ? 'Right Cluster' : '3rd Left Square'}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Sliders for Active Mode */}
            <div className="mt-2 grid grid-cols-3 gap-2 text-[11px]">
              <label className="flex flex-col gap-0.5">
                <div className="flex justify-between font-bold text-[var(--ui-muted)]">
                  <span>Opacity</span>
                  <span className="font-mono-num text-[var(--ui-ink)]">
                    {Math.round(activeProfile.opacity * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={35}
                  max={100}
                  step={5}
                  value={Math.round(activeProfile.opacity * 100)}
                  onChange={(e) => patchActiveProfile({ opacity: Number(e.target.value) / 100 })}
                  className="accent-[var(--ui-primary)]"
                />
              </label>

              <label className="flex flex-col gap-0.5">
                <div className="flex justify-between font-bold text-[var(--ui-muted)]">
                  <span>Button Size</span>
                  <span className="font-mono-num text-[var(--ui-ink)]">
                    {Math.round(activeProfile.buttonScale * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={75}
                  max={135}
                  step={5}
                  value={Math.round(activeProfile.buttonScale * 100)}
                  onChange={(e) =>
                    patchActiveProfile({ buttonScale: Number(e.target.value) / 100 })
                  }
                  className="accent-[var(--ui-primary)]"
                />
              </label>

              <label className="flex flex-col gap-0.5">
                <div className="flex justify-between font-bold text-[var(--ui-muted)]">
                  <span>Move Pad Size</span>
                  <span className="font-mono-num text-[var(--ui-ink)]">
                    {Math.round(activeProfile.joystickSize * 100)}%
                  </span>
                </div>
                <input
                  type="range"
                  min={75}
                  max={135}
                  step={5}
                  value={Math.round(activeProfile.joystickSize * 100)}
                  onChange={(e) =>
                    patchActiveProfile({ joystickSize: Number(e.target.value) / 100 })
                  }
                  className="accent-[var(--ui-sky)]"
                />
              </label>
            </div>
          </div>
        )}

        {/* Draggable Handles for Current Mode */}
        {handles.map((h) => {
          const pos = getSlotPos(h.slot);
          const isSelected = selectedSlot === h.slot;
          const isDragging = draggingSlot === h.slot;

          if (h.kind === 'move') {
            const scale = activeProfile.joystickSize;
            const w =
              movementStyle === 'slider'
                ? Math.round(TOUCH_SLIDER_WIDTH_PX * scale)
                : movementStyle === 'joystick'
                  ? Math.round(TOUCH_JOYSTICK_SIZE_PX * scale)
                  : Math.round(
                      (TOUCH_MOVE_BTN_WIDTH_PX * (showLeftSquareJump ? 3 : 2) +
                        TOUCH_MOVE_BTN_GAP_PX * (showLeftSquareJump ? 2 : 1)) *
                        scale
                    );
            const height =
              movementStyle === 'slider'
                ? Math.round(TOUCH_SLIDER_HEIGHT_PX * scale)
                : movementStyle === 'joystick'
                  ? Math.round(TOUCH_JOYSTICK_SIZE_PX * scale)
                  : Math.round(TOUCH_MOVE_BTN_HEIGHT_PX * scale);

            return (
              <div
                key={h.slot}
                data-testid={`layout-handle-${h.slot}`}
                onPointerDown={handlePointerDown(h.slot)}
                onPointerMove={handlePointerMove(h.slot)}
                onPointerUp={handlePointerEnd(h.slot)}
                onPointerCancel={handlePointerEnd(h.slot)}
                className={`absolute flex cursor-grab items-center justify-center transition-transform active:cursor-grabbing ${
                  isDragging ? 'z-30 scale-105' : 'z-20'
                }`}
                style={{
                  left: `${pos.xPct}%`,
                  top: `${pos.yPct}%`,
                  width: `${w}px`,
                  height: `${height}px`,
                  transform: 'translate(-50%, -50%)',
                  opacity: activeProfile.opacity,
                }}
              >
                {movementStyle === 'joystick' ? (
                  <div
                    className="relative flex h-full w-full items-center justify-between rounded-full border-2 px-3"
                    style={{
                      backgroundColor: h.bg,
                      borderColor: isSelected ? '#FFD400' : h.border,
                    }}
                  >
                    <span className="font-anton text-xs text-white/75">◀</span>
                    <span className="font-anton text-xs text-white/75">▶</span>
                    <div
                      className="flex items-center justify-center rounded-full border-2 border-[#14101A] bg-[#38BDF8] font-anton text-xs text-[#14101A]"
                      style={{
                        width: `${Math.round(TOUCH_JOYSTICK_KNOB_PX * scale)}px`,
                        height: `${Math.round(TOUCH_JOYSTICK_KNOB_PX * scale)}px`,
                      }}
                    >
                      ↔
                    </div>
                  </div>
                ) : movementStyle === 'slider' ? (
                  <div
                    className="relative flex h-full w-full items-center justify-between rounded-md border-2 px-3"
                    style={{
                      backgroundColor: h.bg,
                      borderColor: isSelected ? '#FFD400' : h.border,
                    }}
                  >
                    <span className="font-anton text-xs text-white/75">◀ LEFT</span>
                    <div
                      className="flex items-center justify-center rounded border-2 border-[#14101A] bg-[#38BDF8] font-anton text-xs text-[#14101A]"
                      style={{
                        width: `${Math.round(TOUCH_SLIDER_THUMB_PX * scale)}px`,
                        height: `${Math.max(24, height - 8)}px`,
                      }}
                    >
                      ↔
                    </div>
                    <span className="font-anton text-xs text-white/75">RIGHT ▶</span>
                  </div>
                ) : (
                  <div
                    className="flex h-full w-full items-center"
                    style={{ gap: `${Math.round(TOUCH_MOVE_BTN_GAP_PX * scale)}px` }}
                  >
                    <div
                      className="font-anton flex h-full flex-1 flex-col items-center justify-center rounded-md border-2"
                      style={{
                        backgroundColor: h.bg,
                        borderColor: isSelected ? '#FFD400' : h.border,
                        color: h.textColor,
                      }}
                    >
                      <span className="text-sm leading-none">◀</span>
                      <span className="mt-0.5 text-[9px] tracking-wider">LEFT</span>
                    </div>
                    <div
                      className="font-anton flex h-full flex-1 flex-col items-center justify-center rounded-md border-2"
                      style={{
                        backgroundColor: h.bg,
                        borderColor: isSelected ? '#FFD400' : h.border,
                        color: h.textColor,
                      }}
                    >
                      <span className="text-sm leading-none">▶</span>
                      <span className="mt-0.5 text-[9px] tracking-wider">RIGHT</span>
                    </div>
                    {showLeftSquareJump && (
                      <div
                        className="font-anton flex h-full flex-1 flex-col items-center justify-center rounded-md border-2"
                        style={{
                          backgroundColor: '#EA580C',
                          borderColor: '#FED7AA',
                          color: '#FFFFFF',
                        }}
                      >
                        <span className="text-sm leading-none">▲</span>
                        <span className="mt-0.5 text-[9px] tracking-wider">JUMP</span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          }

          const size = Math.round(h.sizePx * activeProfile.buttonScale);
          return (
            <div
              key={h.slot}
              data-testid={`layout-handle-${h.slot}`}
              onPointerDown={handlePointerDown(h.slot)}
              onPointerMove={handlePointerMove(h.slot)}
              onPointerUp={handlePointerEnd(h.slot)}
              onPointerCancel={handlePointerEnd(h.slot)}
              className={`font-anton absolute flex flex-col items-center justify-center overflow-hidden rounded-full border-2 transition-transform ${
                h.fixed ? 'cursor-not-allowed' : 'cursor-grab active:cursor-grabbing'
              } ${isDragging ? 'z-30 scale-110' : 'z-20'}`}
              style={{
                left: `${pos.xPct}%`,
                top: `${pos.yPct}%`,
                width: `${size}px`,
                height: `${size}px`,
                transform: 'translate(-50%, -50%)',
                opacity: activeProfile.opacity,
                backgroundColor: h.bg,
                borderColor: isSelected ? '#FFD400' : h.border,
                color: h.textColor,
                boxShadow: '0 2px 6px rgba(0, 0, 0, 0.45)',
              }}
            >
              <span className="text-xs leading-none">{h.label}</span>
              <span className="font-mono-num mt-0.5 text-[8px] font-bold text-white/80">
                {h.fixed ? 'FIXED' : `${Math.round(pos.xPct)}%,${Math.round(pos.yPct)}%`}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
