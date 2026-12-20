// Pure 6-step Interactive Tutorial definition & state progression.
// Supports preset-based single-key PC hints vs Mobile ('basic' | 'detailed' | 'auto') control hints,
// pulsing highlight keys, slow-mo guidance cue on rep 1, and reward gating.

import {
  DEFAULT_PC_CONTROL_PRESET,
  getPcActionLabel,
  getPcMoveLabel,
  sanitizePcControlPreset,
} from './pcControls';
import type {
  PcControlPresetId,
  TouchControlMode,
  TutorialHighlightKey,
  TutorialHudState,
} from './types';

export type TutorialStepId =
  | 'move_rcv_slide'
  | 'three_serves'
  | 'spike_bands_feint'
  | 'net_block'
  | 'set_and_dump'
  | 'character_skill';

export interface TutorialStepDef {
  id: TutorialStepId;
  stepIndex: number; // 0..5
  title: string;
  instruction: string;
  mobileHints: Record<TouchControlMode, string>;
  repsRequired: number;
  highlightKeysByMode: Record<TouchControlMode, TutorialHighlightKey[]>;
  slowMoCueOnFirstRep: boolean;
}

export const TUTORIAL_REWARD_COINS = 350;
export const TUTORIAL_REWARD_SPEC_POINTS = {
  ws_offense: 1,
  mb_defense: 1,
  s_identity: 1,
} as const;

export const TUTORIAL_STEPS: readonly TutorialStepDef[] = [
  {
    id: 'move_rcv_slide',
    stepIndex: 0,
    title: 'Bước 1 · Đỡ Bước 1 & Trượt Cứu (SLIDE)',
    instruction:
      'Đón bóng rơi bằng Đỡ (RCV) hoặc bay Trượt Cứu (SLIDE). Lưu ý: SLIDE KHÔNG làm tụt thanh Khiên GUARD!',
    mobileHints: {
      basic: 'Mobile (Cơ bản): ◀/▶ di chuyển · Chạm RCV đỡ bóng / SLIDE cứu xa',
      detailed: 'Mobile (Chi tiết): ◀/▶ di chuyển · Nhấn RCV đỡ hoặc SLIDE bay cứu bóng',
      auto: 'Mobile (Tự động): Nhấn RCV đỡ bóng hoặc SLIDE cứu xa (không mất Khiên GUARD)',
    },
    repsRequired: 3,
    highlightKeysByMode: {
      basic: ['move', 'rcv', 'slide'],
      detailed: ['move', 'rcv', 'slide'],
      auto: ['rcv', 'slide'],
    },
    slowMoCueOnFirstRep: true,
  },
  {
    id: 'three_serves',
    stepIndex: 1,
    title: 'Bước 2 · 3 Kiểu Giao Bóng',
    instruction:
      'Thử các kiểu phát bóng qua lưới: Chạm nhanh RCV (Thường), Giữ RCV (Nhảy uy lực), hoặc bấm FLOAT / SPIKE (Bóng lắc).',
    mobileHints: {
      basic: 'Mobile (Cơ bản): Chạm nhanh RCV (Thường) · Giữ RCV (Nhảy uy lực) · FLOAT (Nhảy lắc)',
      detailed: 'Mobile (Chi tiết): Chạm/Giữ RCV phát bóng · FLOAT tung bóng lắc khó đỡ',
      auto: 'Mobile (Tự động): Chạm/Giữ RCV phát bóng · hoặc nhấn FLOAT tung bóng lắc',
    },
    repsRequired: 3,
    highlightKeysByMode: {
      basic: ['rcv', 'spike'],
      detailed: ['rcv', 'spike'],
      auto: ['rcv', 'long_spike'],
    },
    slowMoCueOnFirstRep: true,
  },
  {
    id: 'spike_bands_feint',
    stepIndex: 2,
    title: 'Bước 3 · Đập 3 Dải Sân & Bỏ Nhỏ',
    instruction:
      'Bật nhảy đập bóng sang 3 vùng Ngắn (gần lưới), Vừa hoặc Sâu cuối sân — hoặc bấm Đỡ/Chuyền trên không để Bỏ nhỏ!',
    mobileHints: {
      basic: 'Mobile (Cơ bản): ◀/▶ lấy đà + SPIKE nhảy đập · RCV trên không để Bỏ nhỏ',
      detailed: 'Mobile (Chi tiết): SPIKE nhảy đập (+ ◀/▶ chỉnh sâu/ngắn) · RCV trên không để Bỏ nhỏ',
      auto: 'Mobile (Tự động): Nhấn GẦN (Short) hoặc XA (Long) nhảy đập · RCV trên không để Bỏ nhỏ',
    },
    repsRequired: 3,
    highlightKeysByMode: {
      basic: ['spike', 'move'],
      detailed: ['spike', 'rcv'],
      auto: ['short_spike', 'long_spike'],
    },
    slowMoCueOnFirstRep: true,
  },
  {
    id: 'net_block',
    stepIndex: 3,
    title: 'Bước 4 · Nhảy Chắn Lưới (BLOCK)',
    instruction:
      'Áp sát lưới và bật nhảy chắn đúng lúc chủ công đối phương vung tay để chặn đứng hoặc làm mềm cú đập.',
    mobileHints: {
      basic: 'Mobile (Cơ bản): Tiến sát lưới · Nhấn RCV (tự chuyển CHẮN) khi đối thủ bật nhảy',
      detailed: 'Mobile (Chi tiết): Áp sát lưới · Nhấn giữ BLOCK dựng tường chắn trên không',
      auto: 'Mobile (Tự động): Tự áp lưới · Nhấn RCV (tự chuyển CHẮN) đúng nhịp để Chắn bóng',
    },
    repsRequired: 2,
    highlightKeysByMode: {
      basic: ['move', 'rcv'],
      detailed: ['move', 'block'],
      auto: ['rcv'],
    },
    slowMoCueOnFirstRep: true,
  },
  {
    id: 'set_and_dump',
    stepIndex: 4,
    title: 'Bước 5 · Chuyền Hai & Setter Dump',
    instruction:
      'Chạm 2 đứng đất sẽ Chuyền cho đồng đội (giữ hướng để chỉnh Cao/Nhanh). Nhảy chạm 2 sát lưới để Bỏ bóng Setter Dump!',
    mobileHints: {
      basic: 'Mobile (Cơ bản): Chạm RCV chuyền 2 · Hoặc nhảy sát lưới bấm SPIKE bỏ bóng lừa chắn',
      detailed: 'Mobile (Chi tiết): RCV chuyền hai · SPIKE trên không sát lưới để Dump',
      auto: 'Mobile (Tự động): RCV chuyền hai mượt cho chủ công · hoặc GẦN trên không để Dump',
    },
    repsRequired: 2,
    highlightKeysByMode: {
      basic: ['rcv', 'spike'],
      detailed: ['rcv', 'spike'],
      auto: ['rcv', 'short_spike'],
    },
    slowMoCueOnFirstRep: true,
  },
  {
    id: 'character_skill',
    stepIndex: 5,
    title: 'Bước 6 · Đặc Tính & Kỹ Năng (SKILL)',
    instruction:
      'Dùng nút SKILL góc trên trái (khi nhân vật có kỹ năng chủ động/đổi thế) hoặc nạp thanh Đặc Tính rồi đập ghi điểm!',
    mobileHints: {
      basic: 'Mobile (Cơ bản): Chạm SKILL góc trên trái (nếu có) · Nhảy SPIKE tung đòn quyết định',
      detailed: 'Mobile (Chi tiết): Chạm SKILL góc trên trái (nếu có) · Nhảy SPIKE kết thúc pha bóng',
      auto: 'Mobile (Tự động): Chạm SKILL góc trên trái (nếu có) · Nhấn XA / GẦN đập bóng ghi điểm',
    },
    repsRequired: 2,
    highlightKeysByMode: {
      basic: ['skill', 'spike'],
      detailed: ['skill', 'spike'],
      auto: ['skill', 'long_spike'],
    },
    slowMoCueOnFirstRep: true,
  },
];

export function buildPcTutorialHint(
  stepId: TutorialStepId,
  preset: PcControlPresetId = DEFAULT_PC_CONTROL_PRESET
): string {
  const p = sanitizePcControlPreset(preset);
  const move = getPcMoveLabel(p);
  const spk = getPcActionLabel(p, 'spike');
  const rcv = getPcActionLabel(p, 'rcv');
  const sld = getPcActionLabel(p, 'slide');
  const blk = getPcActionLabel(p, 'block');
  const skl = getPcActionLabel(p, 'skill');

  switch (stepId) {
    case 'move_rcv_slide':
      return `PC: ${move} Di chuyển · ${rcv} Đỡ bước 1 · ${sld} Trượt cứu (SLIDE không mất Khiên)`;
    case 'three_serves':
      return `PC: Chạm nhanh ${rcv} (Thường) · Giữ ${rcv} (Nhảy uy lực) · ${spk} (Phát lắc Float)`;
    case 'spike_bands_feint':
      return `PC: ${spk} Nhảy & Đập (+ ${move} chỉnh Gần/Vừa/Sâu) · ${rcv} trên không để Bỏ nhỏ`;
    case 'net_block':
      return `PC: Tiến sát lưới · Bấm hoặc giữ ${blk} để nhảy Chắn bóng đúng nhịp`;
    case 'set_and_dump':
      return `PC: ${rcv} đứng đất = Chuyền 2 (+ ${move} chỉnh tầm) · Nhảy sát lưới bấm ${spk} = Setter Dump`;
    case 'character_skill':
      return `PC: ${skl} kích hoạt Kỹ năng (nếu có) · Nhảy ${spk} đập bóng cường hóa vượt lưới`;
  }
}

export interface TutorialSessionState {
  active: boolean;
  stepIndex: number;
  repsCompleted: number;
  feedbackText: string | null;
  slowMoCueActive: boolean;
  completedAll: boolean;
  repPhase: 'feed_delay' | 'active' | 'rep_done';
  repTimer: number;
  slowMoCueUsedThisStep: boolean;
  repScored: boolean;
  humanTouchedRep: boolean;
  blockFeederJumped: boolean;
  blockFeederSpiked: boolean;
  skillActivatedThisStep: boolean;
}

export function createInitialTutorialSession(): TutorialSessionState {
  return {
    active: true,
    stepIndex: 0,
    repsCompleted: 0,
    feedbackText: 'Thực hiện từng bước theo hướng dẫn — Bấm Bỏ qua bất cứ lúc nào.',
    slowMoCueActive: false,
    completedAll: false,
    repPhase: 'feed_delay',
    repTimer: 0.45,
    slowMoCueUsedThisStep: false,
    repScored: false,
    humanTouchedRep: false,
    blockFeederJumped: false,
    blockFeederSpiked: false,
    skillActivatedThisStep: false,
  };
}

export function getTutorialStepDef(stepIndex: number): TutorialStepDef {
  const safeIdx = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, Math.floor(stepIndex)));
  return TUTORIAL_STEPS[safeIdx];
}

export function advanceTutorialRep(
  session: TutorialSessionState,
  success: boolean,
  feedback: string
): {
  next: TutorialSessionState;
  stepCompleted: boolean;
  allCompleted: boolean;
} {
  const def = getTutorialStepDef(session.stepIndex);
  if (!success) {
    return {
      next: {
        ...session,
        feedbackText: feedback,
        repPhase: 'rep_done',
        repTimer: 0.72,
        repScored: true,
        slowMoCueActive: false,
      },
      stepCompleted: false,
      allCompleted: false,
    };
  }

  const nextReps = session.repsCompleted + 1;
  if (nextReps >= def.repsRequired) {
    const nextStepIdx = session.stepIndex + 1;
    if (nextStepIdx >= TUTORIAL_STEPS.length) {
      return {
        next: {
          ...session,
          repsCompleted: def.repsRequired,
          feedbackText: feedback,
          slowMoCueActive: false,
          completedAll: true,
          repPhase: 'rep_done',
          repTimer: 0.65,
          repScored: true,
        },
        stepCompleted: true,
        allCompleted: true,
      };
    }

    return {
      next: {
        ...session,
        stepIndex: nextStepIdx,
        repsCompleted: 0,
        feedbackText: `${feedback} · Sang ${TUTORIAL_STEPS[nextStepIdx].title}!`,
        slowMoCueActive: false,
        repPhase: 'rep_done',
        repTimer: 0.85,
        slowMoCueUsedThisStep: false,
        repScored: true,
        skillActivatedThisStep: false,
      },
      stepCompleted: true,
      allCompleted: false,
    };
  }

  return {
    next: {
      ...session,
      repsCompleted: nextReps,
      feedbackText: feedback,
      slowMoCueActive: false,
      repPhase: 'rep_done',
      repTimer: 0.72,
      repScored: true,
    },
    stepCompleted: false,
    allCompleted: false,
  };
}

export function skipTutorialSession(session: TutorialSessionState): TutorialSessionState {
  return {
    ...session,
    active: false,
    slowMoCueActive: false,
    completedAll: false,
  };
}

export function buildTutorialHudState(
  session: TutorialSessionState | null,
  touchMode: TouchControlMode,
  isTouchActive: boolean,
  hasActiveSkill: boolean,
  pcPreset: PcControlPresetId = DEFAULT_PC_CONTROL_PRESET
): TutorialHudState | null {
  if (!session || (!session.active && !session.completedAll)) {
    return null;
  }
  const def = getTutorialStepDef(session.stepIndex);
  let highlightKeys = [...def.highlightKeysByMode[touchMode]];
  if (!hasActiveSkill) {
    highlightKeys = highlightKeys.filter((k) => k !== 'skill');
  }
  return {
    active: session.active,
    stepIndex: def.stepIndex,
    totalSteps: TUTORIAL_STEPS.length,
    title: def.title,
    instruction: def.instruction,
    controlHint: isTouchActive
      ? def.mobileHints[touchMode]
      : buildPcTutorialHint(def.id, pcPreset),
    repsCompleted: session.repsCompleted,
    repsRequired: def.repsRequired,
    slowMoCueActive: session.slowMoCueActive,
    highlightKeys,
    feedbackText: session.feedbackText,
    completedAll: session.completedAll,
  };
}
