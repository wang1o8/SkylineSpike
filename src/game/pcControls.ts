// Preset-based PC Controls module with a decoupled keymap schema ready for future custom remapping.
// Strict 1-key-per-action presentation across HUD, Settings, Tutorial, and Training.

import type {
  GameMode,
  PcControlPresetId,
  RallyPhase,
  TouchControlMode,
} from './types';

export type PcControlAction =
  | 'moveLeft'
  | 'moveRight'
  | 'jump'
  | 'spike'
  | 'rcv'
  | 'slide'
  | 'block'
  | 'skill'
  | 'switchChar';

export interface PcActionBinding {
  codes: readonly string[];
  mouseButton?: 0 | 2;
  label: string;
  compactLabel: string;
}

export type PcKeymapBindings = Record<PcControlAction, PcActionBinding>;

export interface PcControlPresetDef {
  id: PcControlPresetId;
  name: string;
  shortName: string;
  description: string;
  bindings: PcKeymapBindings;
}

export const DEFAULT_PC_CONTROL_PRESET: PcControlPresetId = 'wasd_jkl';

const SEPARATE_JUMP_BINDING: PcActionBinding = {
  codes: ['Space'],
  label: 'Space',
  compactLabel: 'Space',
};

const WASD_MOUSE_SEPARATE_BLOCK_BINDING: PcActionBinding = {
  codes: ['KeyW'],
  label: 'W',
  compactLabel: 'W',
};

const SWITCH_CHAR_BINDING: PcActionBinding = {
  codes: ['KeyQ', 'Tab'],
  label: 'Q / Tab',
  compactLabel: 'Q',
};

export const PC_CONTROL_PRESETS: Record<PcControlPresetId, PcControlPresetDef> = {
  wasd_jkl: {
    id: 'wasd_jkl',
    name: 'WASD + JKL (Mặc định)',
    shortName: 'WASD + JKL',
    description: 'A/D Di chuyển · Space/J Nạp đà Nhảy & Đập · Giữ K Đỡ/Bỏ nhỏ · L Trượt · W Chắn · Q/1-3 Đổi người',
    bindings: {
      moveLeft: { codes: ['KeyA'], label: 'A', compactLabel: 'A' },
      moveRight: { codes: ['KeyD'], label: 'D', compactLabel: 'D' },
      jump: SEPARATE_JUMP_BINDING,
      spike: { codes: ['KeyJ'], label: 'J', compactLabel: 'J' },
      rcv: { codes: ['KeyK'], label: 'K', compactLabel: 'K' },
      slide: { codes: ['KeyL'], label: 'L', compactLabel: 'L' },
      block: { codes: ['KeyW'], label: 'W', compactLabel: 'W' },
      skill: { codes: ['KeyU'], label: 'U', compactLabel: 'U' },
      switchChar: SWITCH_CHAR_BINDING,
    },
  },
  arrows_zxc: {
    id: 'arrows_zxc',
    name: 'Phím Mũi Tên + ZXC',
    shortName: '←→ + ZXC',
    description: '←/→ Di chuyển · Space/Z Nạp đà Nhảy & Đập · Giữ X Đỡ/Bỏ nhỏ · C Trượt · ↑ Chắn · Q/1-3 Đổi người',
    bindings: {
      moveLeft: { codes: ['ArrowLeft'], label: '←', compactLabel: '←' },
      moveRight: { codes: ['ArrowRight'], label: '→', compactLabel: '→' },
      jump: SEPARATE_JUMP_BINDING,
      spike: { codes: ['KeyZ'], label: 'Z', compactLabel: 'Z' },
      rcv: { codes: ['KeyX'], label: 'X', compactLabel: 'X' },
      slide: { codes: ['KeyC'], label: 'C', compactLabel: 'C' },
      block: { codes: ['ArrowUp'], label: '↑', compactLabel: '↑' },
      skill: { codes: ['KeyA'], label: 'A', compactLabel: 'A' },
      switchChar: SWITCH_CHAR_BINDING,
    },
  },
  wasd_mouse: {
    id: 'wasd_mouse',
    name: 'WASD + Chuột',
    shortName: 'WASD + Chuột',
    description: 'A/D Di chuyển · LMB Nạp đà Nhảy & Đập · Giữ RMB Đỡ/Bỏ nhỏ · Shift Trượt · Space Chắn · Q/1-3 Đổi người',
    bindings: {
      moveLeft: { codes: ['KeyA'], label: 'A', compactLabel: 'A' },
      moveRight: { codes: ['KeyD'], label: 'D', compactLabel: 'D' },
      jump: SEPARATE_JUMP_BINDING,
      spike: { codes: [], mouseButton: 0, label: 'Chuột trái', compactLabel: 'LMB' },
      rcv: { codes: [], mouseButton: 2, label: 'Chuột phải', compactLabel: 'RMB' },
      slide: { codes: ['ShiftLeft', 'ShiftRight'], label: 'Shift', compactLabel: 'Shift' },
      block: { codes: ['Space'], label: 'Space', compactLabel: 'Space' },
      skill: { codes: ['KeyE'], label: 'E', compactLabel: 'E' },
      switchChar: SWITCH_CHAR_BINDING,
    },
  },
};

export const PC_CONTROL_PRESET_LIST: readonly PcControlPresetDef[] = [
  PC_CONTROL_PRESETS.wasd_jkl,
  PC_CONTROL_PRESETS.arrows_zxc,
  PC_CONTROL_PRESETS.wasd_mouse,
];

export interface PcActionMetaItem {
  action: PcControlAction;
  label: string;
  detail: string;
}

export const PC_ACTION_META: readonly PcActionMetaItem[] = [
  { action: 'moveLeft', label: 'Di chuyển Trái', detail: 'Chạy lùi / căn điểm tiếp xúc bóng' },
  { action: 'moveRight', label: 'Di chuyển Phải', detail: 'Chạy tiến / căn điểm tiếp xúc bóng' },
  { action: 'jump', label: 'Nạp đà Nhảy (Charge Jump)', detail: 'Giữ để hạ gối nạp lực → thả bật nhảy (vùng vàng = Boom Jump!)' },
  { action: 'spike', label: 'Nhảy / Đập (SPIKE)', detail: 'Dưới đất giữ nạp đà nhảy · Trên không bấm đập theo điểm chạm bóng' },
  { action: 'rcv', label: 'Thủ Đỡ / Chuyền / Bỏ nhỏ', detail: 'Dưới đất GIỮ để thủ thế đỡ · Chạm 2 Chuyền · Trên không bấm Bỏ nhỏ (Feint)' },
  { action: 'slide', label: 'Trượt cứu (SLIDE)', detail: 'Lao trượt cứu bóng xa theo hướng di chuyển · 0 hao Khiên Đội' },
  { action: 'block', label: 'Nhảy Chắn (BLOCK)', detail: 'Nhảy chắn sát lưới · Giữ để nén lực nhảy cao hơn' },
  { action: 'skill', label: 'Kỹ năng (SKILL)', detail: 'Đổi thế / Kích hoạt chiêu thức chủ động (nếu có)' },
  { action: 'switchChar', label: 'Đổi nhân vật (WS/MB/S)', detail: 'Q / Tab xoay vòng vị trí · Phím 1 / 2 / 3 chọn thẳng WS / MB / S' },
];

export const PC_ACTION_META_SEPARATE_JUMP: readonly PcActionMetaItem[] = [
  { action: 'moveLeft', label: 'Di chuyển Trái', detail: 'Chạy lùi / căn điểm tiếp xúc bóng' },
  { action: 'moveRight', label: 'Di chuyển Phải', detail: 'Chạy tiến / căn điểm tiếp xúc bóng' },
  { action: 'jump', label: 'Nạp đà Nhảy (JUMP)', detail: 'Giữ để hạ gối nạp lực → thả bật nhảy (tách riêng khỏi nút Đập)' },
  { action: 'spike', label: 'Đập / Float (SPIKE)', detail: 'Chỉ Đập khi trên không · Giữ trên đất khi phát bóng để Phát Float' },
  { action: 'rcv', label: 'Thủ Đỡ / Chuyền / Bỏ nhỏ', detail: 'Dưới đất GIỮ để thủ thế đỡ · Chạm 2 Chuyền · Trên không bấm Bỏ nhỏ (Feint)' },
  { action: 'slide', label: 'Trượt cứu (SLIDE)', detail: 'Lao trượt cứu bóng xa theo hướng di chuyển · 0 hao Khiên Đội' },
  { action: 'block', label: 'Nhảy Chắn (BLOCK)', detail: 'Nhảy chắn sát lưới · Giữ để nén lực nhảy cao hơn' },
  { action: 'skill', label: 'Kỹ năng (SKILL)', detail: 'Đổi thế / Kích hoạt chiêu thức chủ động (nếu có)' },
  { action: 'switchChar', label: 'Đổi nhân vật (WS/MB/S)', detail: 'Q / Tab xoay vòng vị trí · Phím 1 / 2 / 3 chọn thẳng WS / MB / S' },
];

export function getPcActionMeta(separateJumpButton: boolean = false): readonly PcActionMetaItem[] {
  return separateJumpButton ? PC_ACTION_META_SEPARATE_JUMP : PC_ACTION_META;
}

export function sanitizePcControlPreset(raw: unknown): PcControlPresetId {
  if (raw === 'wasd_jkl' || raw === 'arrows_zxc' || raw === 'wasd_mouse') {
    return raw;
  }
  return DEFAULT_PC_CONTROL_PRESET;
}

export function getPcPresetBindings(
  preset: PcControlPresetId,
  customBindings?: Partial<PcKeymapBindings>,
  separateJumpButton: boolean = false
): PcKeymapBindings {
  const safePreset = sanitizePcControlPreset(preset);
  const base = PC_CONTROL_PRESETS[safePreset].bindings;
  // When separate jump uses Space, move wasd_mouse block to KeyW to prevent collision.
  const effectiveBase =
    separateJumpButton && safePreset === 'wasd_mouse'
      ? { ...base, block: WASD_MOUSE_SEPARATE_BLOCK_BINDING }
      : base;
  if (!customBindings) return effectiveBase;
  return { ...effectiveBase, ...customBindings };
}

export function matchesPcKeyboardAction(
  preset: PcControlPresetId,
  action: PcControlAction,
  code: string,
  customBindings?: Partial<PcKeymapBindings>,
  separateJumpButton: boolean = false
): boolean {
  const binding = getPcPresetBindings(preset, customBindings, separateJumpButton)[action];
  return binding.codes.includes(code);
}

export function matchesPcMouseAction(
  preset: PcControlPresetId,
  action: PcControlAction,
  mouseButton: number,
  customBindings?: Partial<PcKeymapBindings>,
  separateJumpButton: boolean = false
): boolean {
  const binding = getPcPresetBindings(preset, customBindings, separateJumpButton)[action];
  return binding.mouseButton !== undefined && binding.mouseButton === mouseButton;
}

export function getPcActionLabel(
  preset: PcControlPresetId,
  action: PcControlAction,
  compact: boolean = false,
  customBindings?: Partial<PcKeymapBindings>,
  separateJumpButton: boolean = false
): string {
  const binding = getPcPresetBindings(preset, customBindings, separateJumpButton)[action];
  return compact ? binding.compactLabel : binding.label;
}

export function getPcMoveLabel(preset: PcControlPresetId): string {
  return `${getPcActionLabel(preset, 'moveLeft', true)}/${getPcActionLabel(preset, 'moveRight', true)}`;
}

export function getTitleShortcutHint(
  preset: PcControlPresetId,
  separateJumpButton: boolean = false
): string {
  const p = sanitizePcControlPreset(preset);
  const move = getPcMoveLabel(p);
  const jmp = getPcActionLabel(p, 'jump', false, undefined, separateJumpButton);
  const spk = getPcActionLabel(p, 'spike', false, undefined, separateJumpButton);
  const rcv = getPcActionLabel(p, 'rcv', false, undefined, separateJumpButton);
  const sld = getPcActionLabel(p, 'slide', false, undefined, separateJumpButton);
  const blk = getPcActionLabel(p, 'block', false, undefined, separateJumpButton);
  const skl = getPcActionLabel(p, 'skill', false, undefined, separateJumpButton);
  return separateJumpButton
    ? `${move} Di chuyển · Giữ ${jmp} Nhảy · ${spk} Đập · Giữ ${rcv} Đỡ/Bỏ nhỏ · ${sld} Trượt · ${blk} Chắn · Q/1-3 Đổi người`
    : `${move} Di chuyển · Giữ ${jmp}/${spk} Nạp nhảy & Đập · Giữ ${rcv} Đỡ/Bỏ nhỏ · ${sld} Trượt · ${blk} Chắn · Q/1-3 Đổi người`;
}

export function getPcContextualHint(params: {
  preset: PcControlPresetId;
  mode: GameMode;
  rallyPhase: RallyPhase;
  isHumanServing: boolean;
  serveState: string;
  humanGrounded: boolean;
  humanNearNet: boolean;
  ballOnOurSide: boolean;
  touchCount: number;
  hasActiveSkill: boolean;
  touchActive: boolean;
  touchMode: TouchControlMode;
  separateJumpButton?: boolean;
}): string {
  if (params.mode === 'training') {
    return 'Luyện tập: Hoàn thành đủ lượt thử để chấm điểm hạng S+!';
  }

  const sepJump = Boolean(params.separateJumpButton);

  if (params.touchActive) {
    if (params.touchMode === 'auto') {
      return params.isHumanServing
        ? 'Tự động: Chạm/Giữ RCV phát bóng · hoặc nhấn FLOAT phát lắc'
        : sepJump
          ? 'Tự động: Nhân vật tự đón · NHẢY để bật lên · GẦN/XA để đập · RCV gần lưới tự CHẮN'
          : 'Tự động: Nhân vật tự đón · GẦN/XA để đập · RCV gần lưới tự chuyển CHẮN';
    }
    if (params.touchMode === 'detailed') {
      return params.isHumanServing
        ? 'Chi tiết: Chạm/Giữ RCV phát bóng · FLOAT tung bóng lắc'
        : sepJump
          ? 'Chi tiết: NHẢY bật lên · ĐẬP trên không · RCV đỡ/chuyền · SLIDE cứu · BLOCK chắn'
          : 'Chi tiết: SPIKE đập · RCV đỡ/chuyền · SLIDE cứu sàn · BLOCK chắn lưới';
    }
    return params.isHumanServing
      ? 'Cơ bản: Chạm/Giữ RCV phát bóng · hoặc FLOAT tung bóng lắc'
      : sepJump
        ? 'Cơ bản: ◀▶ di chuyển · NHẢY bật lên · ĐẬP trên không · RCV đỡ/chuyền · SLIDE cứu'
        : 'Cơ bản: ◀▶ di chuyển · RCV đỡ/chuyền (gần lưới tự CHẮN) · SLIDE cứu · SPIKE đập';
  }

  const p = sanitizePcControlPreset(params.preset);
  const move = getPcMoveLabel(p);
  const jmp = getPcActionLabel(p, 'jump', false, undefined, sepJump);
  const spk = getPcActionLabel(p, 'spike', false, undefined, sepJump);
  const rcv = getPcActionLabel(p, 'rcv', false, undefined, sepJump);
  const sld = getPcActionLabel(p, 'slide', false, undefined, sepJump);
  const blk = getPcActionLabel(p, 'block', false, undefined, sepJump);
  const skl = getPcActionLabel(p, 'skill', false, undefined, sepJump);

  if (params.rallyPhase === 'serve_ready') {
    return params.isHumanServing
      ? `Chạm nhanh ${rcv} (Thường) · Giữ ${rcv} (Nhảy uy lực) · ${spk} (Phát lắc Float)`
      : 'Đối phương chuẩn bị phát bóng...';
  }

  if (params.rallyPhase === 'serve_tossed' && params.serveState !== 'NORMAL_GAMEPLAY') {
    return params.isHumanServing
      ? sepJump
        ? `Canh vùng vàng: ${jmp} Nhảy đà · ${spk} Đập phát bóng · hoặc ${rcv} phát đứng`
        : `Canh vùng vàng: Bấm ${rcv} đánh bóng · ${move} chỉnh tầm sâu/ngắn`
      : 'Quan sát đường phát bóng của đối phương...';
  }

  if (!params.humanGrounded) {
    return `Trên không: ${spk} Đập (theo điểm chạm bóng) · ${rcv} Bỏ nhỏ (Feint) vượt tay chắn`;
  }

  if (!params.ballOnOurSide) {
    return params.humanNearNet
      ? `Sát lưới: Bấm/giữ ${blk} nhảy Chắn bóng · ${move} giữ vị trí · Q/1-3 Đổi người`
      : `${move} Di chuyển · Sát lưới bấm ${blk} Chắn · Q/1-3 Đổi người${params.hasActiveSkill ? ` · ${skl} Kỹ năng` : ''}`;
  }

  if (params.touchCount === 1) {
    return sepJump
      ? `Chạm 2: ${rcv} Chuyền hai (${move} chỉnh Cao/Nhanh) · hoặc giữ ${jmp} nạp nhảy + ${spk} đập`
      : `Chạm 2: ${rcv} Chuyền hai (${move} chỉnh Cao/Nhanh) · hoặc giữ ${jmp}/${spk} nạp đà bật nhảy`;
  }

  if (params.touchCount >= 2) {
    return sepJump
      ? `Chạm 3: Giữ ${jmp} nạp đà → thả bật nhảy (Boom Jump!) · ${spk} Đập · ${rcv} Bỏ nhỏ`
      : `Chạm 3: Giữ ${jmp}/${spk} nạp đà → thả bật nhảy (Boom Jump!) · ${spk} Đập · ${rcv} Bỏ nhỏ`;
  }

  return `${move} Đón bóng · GIỮ ${rcv} Thủ thế đỡ · ${sld} Trượt cứu (0 hao Khiên) · Q Đổi người`;
}

/**
 * Resolves effective Beginner Mode (Auto approach assist + gentler aerial contact):
 * - Explicit boolean in settings always wins.
 * - null / undefined defaults to ON for Mobile/touch play, OFF (Pro Mode) for PC.
 */
export function resolveBeginnerMode(
  settingValue: boolean | null | undefined,
  isTouchActive: boolean
): boolean {
  if (typeof settingValue === 'boolean') return settingValue;
  return Boolean(isTouchActive);
}
