// Single Source of Truth (SSOT) for all 18 Character Actions × 6 Keyframes (F1–F6 = 108 key poses).
// Authored directly from the 6 Animation Reference Boards (01-idle-run-jump-v2 through 06-skill-block-win-lose)
// and animation-timing.json.
// Pure procedural data + Zero-GC 60Hz sampler (zero allocations in hot match loops).
// Strictly visual: NEVER alters gameplay collision windows, hitboxes, or physics timings.

import { acBackOvershoot, acFastToSlow, acWalkWeight } from './animCurves.ts';
import { CONFIG } from './config.ts';
import type { BonePose, PoseName } from './types.ts';

export const DEG2RAD = Math.PI / 180;

export type AnimationBoardId =
  | 'sheet01'
  | 'sheet02'
  | 'sheet03'
  | 'sheet04'
  | 'sheet05'
  | 'sheet06'
  | 'sheet07'
  | 'sheet08';

export type AnimationActionId =
  | 'idle'
  | 'run'
  | 'jump'
  | 'receive'
  | 'dive'
  | 'set'
  | 'windup'
  | 'swing'
  | 'power'
  | 'tip'
  | 'block'
  | 'serve_toss'
  | 'serve_hit'
  | 'skill_spike'
  | 'skill_set'
  | 'skill_block'
  | 'win'
  | 'lose'
  | 'approach_charge'
  | 'run_back_turn'
  | 'land_recover'
  | 'receive_knockback'
  | 'jump_set'
  | 'block_impact';

export type HandPoseMode = 'relaxed' | 'fist' | 'open_spread' | 'flat_strike' | 'cupped_set';

export type AnimationInterpMode = 'smooth_snap' | 'smooth' | 'stepped';

export interface KeyframeBallGuide {
  // Position in character-local units (facing right +X, relative to floor origin x=0, y=0)
  readonly x: number;
  readonly y: number;
}

export interface ActionKeyPoseData {
  // Torso root offset (local pixels relative to hipYRest = -60, floor at y = 0)
  readonly torsoX: number;
  readonly torsoY: number;
  readonly torsoRotDeg: number; // + = lean forward (+X), - = arch backward (-X)
  readonly pelvisRotDeg?: number; // 3-segment spine: lower hip/pelvis rotation (deg)
  readonly waistRotDeg?: number; // 3-segment spine: mid-waist flex/arch (deg)
  readonly chestRotDeg?: number; // 3-segment spine: upper chest/ribcage arch (deg)
  readonly torsoYaw?: number; // -1 (full back-turn) .. 0 (side profile) .. +1 (3/4 open chest)
  readonly headRotDeg: number; // - = tilt head up, + = tilt head down
  readonly torsoTwist: number; // -4..+4 subtle 3/4 shoulder twist
  readonly hipShiftX: number;
  // Optional preview-only airborne elevation (px above virtual 85% floor; match physics ignores this!)
  readonly previewLiftPx: number;
  readonly airborne: boolean;
  // Arms: Canvas 2D shoulderRot in deg (0 = down, -90 = forward, -180 = up, +45 = back); elbowBend in [0..145] deg
  // left = NEAR bright arm, right = FAR shaded arm (matches realisticRenderer.ts)
  readonly leftShoulderDeg: number;
  readonly leftElbowDeg: number;
  readonly leftHandRotDeg?: number; // wrist snap angle (deg)
  readonly rightShoulderDeg: number;
  readonly rightElbowDeg: number;
  readonly rightHandRotDeg?: number; // wrist snap angle (deg; + = downward whip snap)
  // Legs: anatomical angles -> solved via 2-bone IK (hipFlexDeg: + forward / - backward, kneeBendDeg: 0..140 backward)
  // left = NEAR bright leg, right = FAR shaded leg (matches realisticRenderer.ts)
  readonly leftHipDeg: number;
  readonly leftKneeDeg: number;
  readonly rightHipDeg: number;
  readonly rightKneeDeg: number;
  // World-space foot sole pitch (deg; 0 = flat on floor, + = heel lifted / toe down, - = toe lifted)
  readonly leftFootPitchDeg: number;
  readonly rightFootPitchDeg: number;
  readonly handMode: HandPoseMode;
  readonly allowDiveLegs?: boolean;
  // Optional reference ball position guide (shown ONLY in F4 Reference Lab when Ball Guide toggle is on)
  readonly ballGuide?: KeyframeBallGuide;
}

export interface AnimationActionSpec {
  readonly id: AnimationActionId;
  readonly poseName: PoseName;
  readonly nameVi: string;
  readonly labelEn: string;
  readonly boardId: AnimationBoardId;
  readonly rowOneBased: 1 | 2 | 3;
  readonly loop: boolean;
  readonly holdLast: boolean;
  readonly suggestedFrameHoldMs: readonly [number, number, number, number, number, number];
  readonly suggestedTotalMs: number;
  readonly contactPoseFrame: 3 | 4 | null; // 1-based F3 or F4 (or null)
  readonly noteVi: string;
  readonly frames: readonly [
    ActionKeyPoseData,
    ActionKeyPoseData,
    ActionKeyPoseData,
    ActionKeyPoseData,
    ActionKeyPoseData,
    ActionKeyPoseData,
  ];
}

export interface AnimationBoardMeta {
  readonly id: AnimationBoardId;
  readonly indexLabel: string;
  readonly titleEn: string;
  readonly titleVi: string;
  readonly actionIds: readonly [AnimationActionId, AnimationActionId, AnimationActionId];
}

// Reusable mutable output struct for Zero-GC sampling inside 60Hz match loops
export interface SampledKeyframePose {
  torsoX: number;
  torsoY: number;
  torsoRot: number;
  pelvisRot: number;
  waistRot: number;
  chestRot: number;
  torsoYaw: number;
  headRot: number;
  torsoTwist: number;
  hipShiftX: number;
  previewLiftPx: number;
  airborne: boolean;
  allowDiveLegs: boolean;
  leftShoulderRot: number;
  leftElbowBend: number;
  leftHandRot: number;
  rightShoulderRot: number;
  rightElbowBend: number;
  rightHandRot: number;
  leftHipFlex: number;
  leftKneeBend: number;
  rightHipFlex: number;
  rightKneeBend: number;
  leftFootPitch: number;
  rightFootPitch: number;
  handMode: HandPoseMode;
  frameIndex0: number; // 0..5 active discrete frame index (F1..F6)
  frameBlendT: number; // 0..1 local blend toward next frame
  isContactBeat: boolean; // true during sharp contact-frame snap-hold
}

export function createSampledKeyframePose(): SampledKeyframePose {
  return {
    torsoX: 0,
    torsoY: 0,
    torsoRot: 0,
    pelvisRot: 0,
    waistRot: 0,
    chestRot: 0,
    torsoYaw: 0,
    headRot: 0,
    torsoTwist: 0,
    hipShiftX: 0,
    previewLiftPx: 0,
    airborne: false,
    allowDiveLegs: false,
    leftShoulderRot: 0,
    leftElbowBend: 0,
    leftHandRot: 0,
    rightShoulderRot: 0,
    rightElbowBend: 0,
    rightHandRot: 0,
    leftHipFlex: 0,
    leftKneeBend: 0,
    rightHipFlex: 0,
    rightKneeBend: 0,
    leftFootPitch: 0,
    rightFootPitch: 0,
    handMode: 'relaxed',
    frameIndex0: 0,
    frameBlendT: 0,
    isContactBeat: false,
  };
}

interface KeyPoseExtras {
  pelvisRotDeg?: number;
  waistRotDeg?: number;
  chestRotDeg?: number;
  torsoYaw?: number;
  leftHandRotDeg?: number;
  rightHandRotDeg?: number;
}

// Helper for concise, readable keyframe authoring
function kf(
  torsoX: number,
  torsoY: number,
  torsoRotDeg: number,
  headRotDeg: number,
  torsoTwist: number,
  hipShiftX: number,
  previewLiftPx: number,
  airborne: boolean,
  leftShoulderDeg: number,
  leftElbowDeg: number,
  rightShoulderDeg: number,
  rightElbowDeg: number,
  leftHipDeg: number,
  leftKneeDeg: number,
  rightHipDeg: number,
  rightKneeDeg: number,
  leftFootPitchDeg: number,
  rightFootPitchDeg: number,
  handMode: HandPoseMode,
  ballGuide?: KeyframeBallGuide,
  allowDiveLegs?: boolean,
  ext?: KeyPoseExtras
): ActionKeyPoseData {
  return {
    torsoX,
    torsoY,
    torsoRotDeg,
    pelvisRotDeg: ext?.pelvisRotDeg,
    waistRotDeg: ext?.waistRotDeg,
    chestRotDeg: ext?.chestRotDeg,
    torsoYaw: ext?.torsoYaw,
    headRotDeg,
    torsoTwist,
    hipShiftX,
    previewLiftPx,
    airborne,
    leftShoulderDeg,
    leftElbowDeg,
    leftHandRotDeg: ext?.leftHandRotDeg,
    rightShoulderDeg,
    rightElbowDeg,
    rightHandRotDeg: ext?.rightHandRotDeg,
    leftHipDeg,
    leftKneeDeg,
    rightHipDeg,
    rightKneeDeg,
    leftFootPitchDeg,
    rightFootPitchDeg,
    handMode,
    ballGuide,
    allowDiveLegs,
  };
}

export const ANIMATION_BOARDS: readonly AnimationBoardMeta[] = [
  {
    id: 'sheet01',
    indexLabel: '01',
    titleEn: '01 / LOCOMOTION',
    titleVi: '01 · Di chuyển (Idle, Run, Jump)',
    actionIds: ['idle', 'run', 'jump'],
  },
  {
    id: 'sheet02',
    indexLabel: '02',
    titleEn: '02 / RECEIVE, DIVE & SET',
    titleVi: '02 · Phòng thủ & Chuyền (Receive, Dive, Set)',
    actionIds: ['receive', 'dive', 'set'],
  },
  {
    id: 'sheet03',
    indexLabel: '03',
    titleEn: '03 / WINDUP, SWING & POWER',
    titleVi: '03 · Tấn công (Windup, Swing, Power)',
    actionIds: ['windup', 'swing', 'power'],
  },
  {
    id: 'sheet04',
    indexLabel: '04',
    titleEn: '04 / TIP, BLOCK & SERVE TOSS',
    titleVi: '04 · Bỏ nhỏ, Chắn & Tung giao',
    actionIds: ['tip', 'block', 'serve_toss'],
  },
  {
    id: 'sheet05',
    indexLabel: '05',
    titleEn: '05 / SERVE HIT & SKILL ACTIONS',
    titleVi: '05 · Giao bóng & Kỹ năng Đập/Chuyền',
    actionIds: ['serve_hit', 'skill_spike', 'skill_set'],
  },
  {
    id: 'sheet06',
    indexLabel: '06',
    titleEn: '06 / SKILL BLOCK, WIN & LOSE',
    titleVi: '06 · Kỹ năng Chắn, Thắng & Thua',
    actionIds: ['skill_block', 'win', 'lose'],
  },
  {
    id: 'sheet07',
    indexLabel: '07',
    titleEn: '07 / APPROACH, BACK & LAND',
    titleVi: '07 · Nạp đà, Quay lưng chạy & Tiếp đất',
    actionIds: ['approach_charge', 'run_back_turn', 'land_recover'],
  },
  {
    id: 'sheet08',
    indexLabel: '08',
    titleEn: '08 / KNOCKBACK, SET & BLOCK',
    titleVi: '08 · Trượt lùi, Nhảy chuyền & Chắn sập',
    actionIds: ['receive_knockback', 'jump_set', 'block_impact'],
  },
];

// ============================================================================
// ALL 18 ACTIONS × 6 KEYFRAMES (108 POSES) — MATCHING BOARDS 01–06 & TIMING JSON
// ============================================================================

export const ANIMATION_ACTIONS: readonly AnimationActionSpec[] = [
  // ==========================================================================
  // BOARD 01: IDLE, RUN (v2 alternating near/far), JUMP
  // ==========================================================================
  {
    id: 'idle',
    poseName: 'idle',
    nameVi: 'Đứng',
    labelEn: 'IDLE / LOOP',
    boardId: 'sheet01',
    rowOneBased: 1,
    loop: true,
    holdLast: false,
    suggestedFrameHoldMs: [180, 160, 180, 160, 160, 160],
    suggestedTotalMs: 1000,
    contactPoseFrame: null,
    noteVi: 'Tư thế chuẩn bị bóng chuyền chuẩn The Spike: chân tách trước-sau vững, gối chùng vừa (~20°), thân đổ nhẹ (~19°), 2 tay buông tự nhiên gần gối.',
    frames: [
      // F1: Athletic volleyball ready stance (matches reference sheet & The Spike Cross)
      kf(1.6, 5.4, 19.5, -13, 0.3, 0.4, 0, false, -20, 26, -26, 24, 24, 30, -10, 24, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 5.5, waistRotDeg: 7.0, chestRotDeg: 7.0, torsoYaw: 0.14 }),
      // F2: Gentle inhale — chest lifts slightly, knees soften
      kf(1.4, 4.4, 18.2, -12, 0.4, 0.5, 0, false, -22, 25, -28, 23, 22, 27, -10, 22, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 5.0, waistRotDeg: 6.5, chestRotDeg: 6.7, torsoYaw: 0.15 }),
      // F3: Inhale peak — poised athletic readiness
      kf(1.2, 3.6, 17.4, -11.5, 0.5, 0.5, 0, false, -24, 24, -30, 22, 21, 25, -9, 20, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 4.8, waistRotDeg: 6.2, chestRotDeg: 6.4, torsoYaw: 0.16 }),
      // F4: Smooth exhale — weight settles into soles
      kf(1.5, 4.8, 18.8, -12.5, 0.4, 0.4, 0, false, -21, 25, -27, 23, 23, 28, -10, 23, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 5.2, waistRotDeg: 6.8, chestRotDeg: 6.8, torsoYaw: 0.14 }),
      // F5: Lowest breath settle — knees cushion slightly (~22 deg)
      kf(1.9, 6.2, 20.6, -13.8, 0.2, 0.3, 0, false, -18, 28, -24, 26, 26, 33, -11, 26, 0, 3, 'open_spread', undefined, false, { pelvisRotDeg: 5.8, waistRotDeg: 7.4, chestRotDeg: 7.4, torsoYaw: 0.12 }),
      // F6: Smooth return to F1 ready stance
      kf(1.7, 5.7, 19.8, -13.2, 0.3, 0.4, 0, false, -19, 27, -25, 25, 25, 31, -10, 25, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 5.6, waistRotDeg: 7.1, chestRotDeg: 7.1, torsoYaw: 0.13 }),
    ],
  },
  {
    id: 'run',
    poseName: 'run',
    nameVi: 'Chạy',
    labelEn: 'RUN / LOOP',
    boardId: 'sheet01',
    rowOneBased: 2,
    loop: true,
    holdLast: false,
    suggestedFrameHoldMs: [65, 55, 65, 65, 55, 65],
    suggestedTotalMs: 370,
    contactPoseFrame: null,
    noteVi: 'Chu kỳ 6 khung luân phiên chân gần (F1–F3) và chân xa (F4–F6) chuẩn Run v2, đồng bộ theo tốc độ chạy.',
    frames: [
      // F1: Athletic forward sprint lean (15 deg), long open stride on 7.25-head frame
      kf(3.0, 0.8, 15.5, -10, 2.6, 1.0, 0, false, 44, 82, -58, 94, 42, 16, -26, 52, -8, 28, 'fist', undefined, false, { pelvisRotDeg: 4, waistRotDeg: 5.5, chestRotDeg: 6, torsoYaw: 0.14 }),
      // F2: Support leg compresses smoothly under hip, far knee drives forward
      kf(2.6, 3.2, 14.0, -9, 0.8, 0.3, 0, false, 10, 88, -18, 90, 14, 32, 20, 104, 0, 28, 'fist', undefined, false, { pelvisRotDeg: 3.5, waistRotDeg: 5, chestRotDeg: 5.5, torsoYaw: 0.04 }),
      // F3: Powerful push-off, long airborne flight stride
      kf(3.4, -1.8, 16.5, -10.5, -2.2, -0.6, 6, false, -58, 98, 42, 84, -26, 22, 52, 98, 32, 24, 'fist', undefined, false, { pelvisRotDeg: 4.5, waistRotDeg: 6, chestRotDeg: 6, torsoYaw: -0.14 }),
      // F4: REVERSE of F1
      kf(3.0, 0.8, 15.5, -10, -2.6, -1.0, 0, false, -58, 94, 44, 82, -26, 52, 42, 16, 28, -8, 'fist', undefined, false, { pelvisRotDeg: 4, waistRotDeg: 5.5, chestRotDeg: 6, torsoYaw: -0.14 }),
      // F5: REVERSE of F2
      kf(2.6, 3.2, 14.0, -9, -0.8, -0.3, 0, false, -18, 90, 10, 88, 20, 104, 14, 32, 28, 0, 'fist', undefined, false, { pelvisRotDeg: 3.5, waistRotDeg: 5, chestRotDeg: 5.5, torsoYaw: -0.04 }),
      // F6: REVERSE of F3
      kf(3.4, -1.8, 16.5, -10.5, 2.2, 0.6, 6, false, 42, 84, -58, 98, 52, 98, -26, 22, 24, 32, 'fist', undefined, false, { pelvisRotDeg: 4.5, waistRotDeg: 6, chestRotDeg: 6, torsoYaw: 0.14 }),
    ],
  },
  {
    id: 'jump',
    poseName: 'jump',
    nameVi: 'Nhảy',
    labelEn: 'JUMP / ONE SHOT',
    boardId: 'sheet01',
    rowOneBased: 3,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [90, 50, 100, 80, 100, 100],
    suggestedTotalMs: 520,
    contactPoseFrame: null,
    noteVi: 'Pha trên không (F3–F5) điều khiển bởi vận tốc dọc vy thực tế, F6 tiếp đất giảm chấn theo sự kiện chạm sàn.',
    frames: [
      // F1: Deep explosive squat preload — both arms swept FAR behind back for Boom Jump momentum
      kf(2.6, 16.5, 28, -16, 0, 0.6, 0, false, 68, 14, 62, 16, 48, 92, 38, 86, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 7, waistRotDeg: 10, chestRotDeg: 11, torsoYaw: 0.05 }),
      // F2: Explosive takeoff — arms whip violently skyward, ankles fully plantar-flexed (pointed toes!)
      kf(1.8, -2.5, 2, -10, 0.2, 0.2, 10, true, -142, 16, -136, 18, 6, 16, -6, 20, 44, 46, 'open_spread', undefined, false, { pelvisRotDeg: 1, waistRotDeg: 0, chestRotDeg: 1, torsoYaw: 0.08 }),
      // F3: Rising airborne — tall arched chest, arms rocketing upward, pointed toes
      kf(1.0, -5.5, -7, -14, 0.4, 0, 26, true, -158, 12, -152, 14, 14, 48, 2, 54, 42, 44, 'open_spread', undefined, false, { pelvisRotDeg: -1, waistRotDeg: -2.5, chestRotDeg: -3.5, torsoYaw: 0.05 }),
      // F4: Highest apex airborne — full athletic extension, knees softly tucked, toes pointed
      kf(0.6, -7.0, -10, -16, 0.2, 0, 36, true, -166, 10, -160, 12, 10, 42, -2, 48, 38, 40, 'open_spread', undefined, false, { pelvisRotDeg: -2, waistRotDeg: -3.5, chestRotDeg: -4.5 }),
      // F5: Descending — legs reach toward floor for cushioned impact
      kf(1.2, -2.5, 7, -4, 0, 0, 16, true, -118, 28, -110, 30, 18, 24, 6, 28, 18, 20, 'open_spread'),
      // F6: Grounded deep knee-bend landing absorption
      kf(2.4, 14.5, 22, -12, 0, 0.4, 0, false, -34, 44, -26, 46, 44, 82, 32, 76, 0, 0, 'open_spread', undefined, false, { pelvisRotDeg: 6, waistRotDeg: 8, chestRotDeg: 8 }),
    ],
  },

  // ==========================================================================
  // BOARD 02: RECEIVE, DIVE, SET
  // ==========================================================================
  {
    id: 'receive',
    poseName: 'receive',
    nameVi: 'Đỡ bóng',
    labelEn: 'RECEIVE',
    boardId: 'sheet02',
    rowOneBased: 1,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [70, 90, 45, 65, 100, 100],
    suggestedTotalMs: 470,
    contactPoseFrame: 3,
    noteVi: 'Khung chạm F3 ghép cẳng tay phẳng vững, F4 nhún nhẹ hấp thụ lực (không vung tay kiểu bóng chày).',
    frames: [
      // F1: Very low athletic ready stance, knees dropped deep
      kf(2.8, 12.0, 24, -16, 0.4, 0.6, 0, false, -32, 36, -38, 34, 42, 68, 16, 58, 0, 4, 'open_spread', undefined, false, { pelvisRotDeg: 7, waistRotDeg: 8, chestRotDeg: 9, torsoYaw: 0.12 }),
      // F2: Both arms locked completely straight forming a crisp flat forearm platform
      kf(4.2, 15.5, 31, -21, 0.6, 1.1, 0, false, -52, 3, -50, 3, 48, 80, 18, 70, 0, 6, 'fist', { x: 42, y: -52 }, false, { pelvisRotDeg: 9, waistRotDeg: 11, chestRotDeg: 11, torsoYaw: 0.16 }),
      // F3: CONTACT — ultra-low center of gravity, joined straight forearms meet ball cleanly
      kf(5.2, 16.8, 34, -24, 0.8, 1.3, 0, false, -62, 2, -60, 2, 50, 84, 20, 74, 0, 8, 'fist', { x: 38, y: -44 }, false, { pelvisRotDeg: 10, waistRotDeg: 12, chestRotDeg: 12, torsoYaw: 0.18 }),
      // F4: Smooth upward knee-drive follow-through cushioning ball to Setter
      kf(3.4, 11.2, 23, -17, 0.5, 0.8, 0, false, -72, 4, -68, 4, 38, 62, 10, 52, 0, 4, 'fist', { x: 44, y: -88 }, false, { pelvisRotDeg: 6, waistRotDeg: 8, chestRotDeg: 9, torsoYaw: 0.12 }),
      // F5: Recover balance upward
      kf(1.8, 5.8, 13, -9, 0.2, 0.4, 0, false, -26, 24, -22, 24, 24, 36, -4, 30, 0, 2, 'relaxed'),
      // F6: Settle back to ready
      kf(0.8, 3.6, 9, -5.5, -0.2, 0.2, 0, false, -16, 46, -24, 42, 19, 26, -9, 20, 0, 0, 'relaxed'),
    ],
  },
  {
    id: 'dive',
    poseName: 'dive',
    nameVi: 'Cứu bóng',
    labelEn: 'DIVE',
    boardId: 'sheet02',
    rowOneBased: 2,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [70, 70, 70, 100, 140, 140],
    suggestedTotalMs: 590,
    contactPoseFrame: 3,
    noteVi: 'Đủ 6 pha cứu bóng: rướn thấp → đạp lao → bay ngang 1 tay cứu bóng (F3) → hạ sát sàn chống tay → co gối bật dậy.',
    frames: [
      // F1: Low explosive lunge into floor slide
      kf(8.0, 20.0, 48, -30, 1.6, 2.2, 0, false, -52, 8, 28, 32, 48, 82, -38, 28, 0, 28, 'open_spread', undefined, true, { pelvisRotDeg: 14, waistRotDeg: 17, chestRotDeg: 17, torsoYaw: 0.25 }),
      // F2: Launch low parallel to hardwood floor
      kf(12.5, 27.5, 68, -42, 2.0, 2.6, 2, true, -88, 6, 44, 24, -34, 34, -58, 20, 24, 36, 'open_spread', undefined, true, { pelvisRotDeg: 20, waistRotDeg: 24, chestRotDeg: 24, torsoYaw: 0.35 }),
      // F3: CONTACT — flat The-Spike-style floor slide, 1 lead arm stretched fully to scoop ball, legs straight trailing!
      kf(17.5, 39.0, 86, -56, 1.6, 2.4, 0, false, -98, 2, 18, 32, -78, 10, -82, 14, 40, 42, 'flat_strike', { x: 56, y: -18 }, true, { pelvisRotDeg: 28, waistRotDeg: 30, chestRotDeg: 28, torsoYaw: 0.42, leftHandRotDeg: -22 }),
      // F4: Chest gliding low across floor, bracing palm slides forward, legs extended flat
      kf(15.5, 42.0, 82, -52, 0.8, 1.8, 0, false, -56, 16, -28, 24, -80, 8, -84, 12, 36, 38, 'open_spread', undefined, true, { pelvisRotDeg: 26, waistRotDeg: 28, chestRotDeg: 28, torsoYaw: 0.22 }),
      // F5: Push-up roll recovery — front knee tucks under, palms press off floor
      kf(9.5, 32.0, 54, -32, 0.6, 1.0, 0, false, -28, 16, -18, 20, 46, 118, -56, 44, 12, 28, 'open_spread', undefined, true, { pelvisRotDeg: 16, waistRotDeg: 19, chestRotDeg: 19 }),
      // F6: Spring up into crouched ready stance
      kf(2.4, 12.0, 22, -12, 0.2, 0.5, 0, false, -28, 44, -22, 46, 40, 74, 26, 66, 0, 2, 'open_spread', undefined, false),
    ],
  },
  {
    id: 'set',
    poseName: 'set',
    nameVi: 'Chuyền 2',
    labelEn: 'SET',
    boardId: 'sheet02',
    rowOneBased: 3,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [70, 85, 45, 65, 90, 90],
    suggestedTotalMs: 445,
    contactPoseFrame: 3,
    noteVi: 'Chạm bóng bằng đầu ngón tay trước trán tại F3, sau đó duỗi đồng bộ gối & khuỷu tay đẩy bóng ở F4.',
    frames: [
      // F1: ready under ball looking up
      kf(0.8, 7.5, 10, -18, 0.2, 0.3, 0, false, -34, 72, -42, 68, 32, 54, 12, 46, 0, 2, 'cupped_set'),
      // F2: knees bent, hands form triangle above forehead, elbows flexed
      kf(0.6, 6.2, 2, -26, 0.4, 0.2, 0, false, -118, 74, -124, 70, 28, 46, 6, 40, 0, 2, 'cupped_set', { x: 24, y: -112 }),
      // F3: CONTACT — ball just above fingertips at forehead height, wrists cocked
      kf(0.8, 3.8, -5, -30, 0.5, 0.2, 0, false, -132, 58, -138, 54, 20, 34, -2, 28, 4, 6, 'cupped_set', { x: 18, y: -102 }),
      // F4: push through knees and elbows together, hands extend up-right, ball departs
      kf(1.4, -2.5, -10, -24, 0.4, 0.1, 8, true, -148, 12, -144, 14, 6, 14, -8, 16, 26, 28, 'open_spread', { x: 34, y: -126 }),
      // F5: follow-through wrists relaxed outward with hands still raised
      kf(1.2, -1.2, -6, -16, 0.2, 0.1, 4, false, -134, 14, -128, 16, 10, 18, -6, 18, 14, 16, 'open_spread'),
      // F6: arms lower smoothly to ready
      kf(0.8, 4.2, 9, -6, 0, 0.2, 0, false, -18, 48, -26, 44, 20, 28, -8, 22, 0, 0, 'relaxed'),
    ],
  },

  // ==========================================================================
  // BOARD 03: WINDUP, SWING, POWER
  // ==========================================================================
  {
    id: 'windup',
    poseName: 'spike_windup',
    nameVi: 'Lấy đà',
    labelEn: 'WINDUP',
    boardId: 'sheet03',
    rowOneBased: 1,
    loop: false,
    holdLast: true,
    suggestedFrameHoldMs: [65, 75, 90, 50, 70, 90],
    suggestedTotalMs: 440,
    contactPoseFrame: null,
    noteVi: '3 bước lấy đà & giậm nhảy kết thúc ở tư thế căng cung trên không (F6), nối thẳng vào Đập/Đập cắm không lặp bật.',
    frames: [
      // F1: Accelerating approach step
      kf(2.8, 1.8, 15, -9, 1.8, 0.6, 0, false, -48, 84, 38, 72, 38, 18, -24, 46, -4, 26, 'fist'),
      // F2: Penultimate step, hips drop, BOTH arms sweep deep behind back
      kf(4.0, 10.2, 28, -16, 0.6, 1.0, 0, false, 68, 14, 62, 18, 44, 52, -24, 52, -6, 28, 'open_spread', undefined, false, { pelvisRotDeg: 7, waistRotDeg: 10, chestRotDeg: 11 }),
      // F3: Explosive plant step, deep knee bend, arms cocked back
      kf(3.2, 16.5, 30, -19, 0.2, 0.8, 0, false, 74, 12, 68, 16, 50, 96, 36, 86, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 8, waistRotDeg: 11, chestRotDeg: 11 }),
      // F4: Forceful takeoff, arms whip skyward, pointed toes
      kf(1.8, -1.5, 5, -10, -0.4, 0.2, 12, true, -138, 16, -132, 20, 8, 24, -6, 30, 40, 42, 'open_spread'),
      // F5: Rising airborne — iconic C-arch bow begins, torsoYaw turns back (-0.35), knees fold back
      kf(-1.6, -5.2, -16, -18, -3.0, -0.5, 26, true, -142, 10, -158, 86, -14, 72, -20, 82, 38, 40, 'open_spread', undefined, false, { pelvisRotDeg: -2, waistRotDeg: -6, chestRotDeg: -8, torsoYaw: -0.35, rightHandRotDeg: -20 }),
      // F6: Full iconic The-Spike C-bow pose: torsoYaw = -0.45, 3-segment spine arched, both legs folded behind!
      kf(-3.2, -6.5, -24, -22, -4.0, -0.8, 32, true, -136, 10, -166, 94, -22, 86, -24, 96, 42, 44, 'open_spread', undefined, false, { pelvisRotDeg: -3, waistRotDeg: -9, chestRotDeg: -12, torsoYaw: -0.45, rightHandRotDeg: -26 }),
    ],
  },
  {
    id: 'swing',
    poseName: 'spike_swing',
    nameVi: 'Đập',
    labelEn: 'SWING',
    boardId: 'sheet03',
    rowOneBased: 2,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [55, 35, 32, 38, 85, 100],
    suggestedTotalMs: 345,
    contactPoseFrame: 3,
    noteVi: 'Cánh cung lưng 3 đốt + xoay vai torsoYaw (-0.45 → +0.55) quất tay cực gắt trong 2–3 frame kèm gập cổ tay & Arm Smear Arc.',
    frames: [
      // F1: Full C-bow windup (torsoYaw = -0.45) — seamless continuation from Windup F6
      kf(-3.2, -6.5, -24, -22, -4.0, -0.8, 32, true, -130, 10, -166, 94, -22, 86, -24, 96, 42, 44, 'open_spread', undefined, false, { pelvisRotDeg: -3, waistRotDeg: -9, chestRotDeg: -12, torsoYaw: -0.45, rightHandRotDeg: -26 }),
      // F2: Hips snap forward first while chest unwinds violently (whip lag!)
      kf(0.8, -6.0, -4, -15, -0.6, 0.2, 32, true, -58, 38, -158, 76, 8, 60, -8, 70, 36, 38, 'open_spread', undefined, false, { pelvisRotDeg: 6, waistRotDeg: -2, chestRotDeg: -8, torsoYaw: 0.05, rightHandRotDeg: -18 }),
      // F3: CONTACT — explosive whip-snap to torsoYaw = +0.55, arm fully extended, wrist snaps DOWN (+38 deg)!
      kf(5.6, -5.2, 18, -14, 3.8, 1.0, 30, true, 38, 56, -140, 4, 28, 34, -4, 44, 32, 34, 'flat_strike', { x: 32, y: -124 }, false, { pelvisRotDeg: 4, waistRotDeg: 6, chestRotDeg: 8, torsoYaw: 0.55, rightHandRotDeg: 38 }),
      // F4: Peak follow-through whip — wrist fully snapped (+46 deg), arm slashes down across chest
      kf(6.4, -3.4, 28, -16, 4.0, 1.0, 24, true, 52, 60, -88, 14, 30, 38, 0, 44, 26, 28, 'flat_strike', { x: 56, y: -102 }, false, { pelvisRotDeg: 6, waistRotDeg: 10, chestRotDeg: 12, torsoYaw: 0.48, rightHandRotDeg: 46 }),
      // F5: Follow-through arm sweeps below opposite hip, legs prepare landing
      kf(4.4, -1.6, 24, -12, 2.2, 0.4, 14, true, 40, 48, -28, 22, 20, 34, 4, 38, 18, 20, 'relaxed', undefined, false, { pelvisRotDeg: 6, waistRotDeg: 9, chestRotDeg: 9, torsoYaw: 0.22 }),
      // F6: Cushioned knee-flex landing
      kf(2.2, 12.5, 20, -10, 0.4, 0.4, 0, false, -26, 38, -20, 42, 42, 76, 30, 70, 0, 2, 'relaxed'),
    ],
  },
  {
    id: 'power',
    poseName: 'spike_power',
    nameVi: 'Đập cắm',
    labelEn: 'POWER',
    boardId: 'sheet03',
    rowOneBased: 3,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [70, 35, 30, 35, 85, 110],
    suggestedTotalMs: 365,
    contactPoseFrame: 3,
    noteVi: 'Cánh cung cực sâu (-30° 3 đốt thân, torsoYaw -0.52) rồi vặn nổ sang +0.62 úp cổ tay chém cắm dốc xuống sàn.',
    frames: [
      // F1: Ultra-deep C-bow arch (torsoYaw = -0.52, legs folded sharply behind)
      kf(-4.0, -6.8, -30, -24, -4.2, -1.0, 34, true, -122, 10, -170, 98, -24, 96, -25, 104, 44, 46, 'open_spread', undefined, false, { pelvisRotDeg: -4, waistRotDeg: -11, chestRotDeg: -15, torsoYaw: -0.52, rightHandRotDeg: -30 }),
      // F2: Violent hip-first unwind (pelvis drives forward while chest still cocked)
      kf(0.6, -6.6, -6, -18, -0.8, 0.2, 34, true, 22, 50, -162, 68, 8, 64, -10, 74, 38, 40, 'open_spread', undefined, false, { pelvisRotDeg: 8, waistRotDeg: -3, chestRotDeg: -11, torsoYaw: 0.08, rightHandRotDeg: -22 }),
      // F3: CONTACT — explosive 3/4 chest twist (torsoYaw = +0.62), high palm crushes ball top with +48 deg wrist snap!
      kf(6.8, -5.8, 24, -14, 4.2, 1.2, 32, true, 54, 64, -132, 3, 32, 34, 0, 48, 36, 38, 'flat_strike', { x: 34, y: -124 }, false, { pelvisRotDeg: 5, waistRotDeg: 8, chestRotDeg: 11, torsoYaw: 0.62, rightHandRotDeg: 48 }),
      // F4: Steep pike-fold downward slash across torso
      kf(7.8, -3.0, 42, -22, 4.2, 1.2, 22, true, 58, 70, -56, 12, 34, 44, 6, 54, 28, 30, 'flat_strike', { x: 52, y: -62 }, false, { pelvisRotDeg: 10, waistRotDeg: 15, chestRotDeg: 17, torsoYaw: 0.54, rightHandRotDeg: 52 }),
      // F5: Heavy follow-through descent
      kf(5.0, -0.8, 32, -16, 2.2, 0.6, 12, true, 42, 46, -24, 18, 22, 36, 8, 40, 18, 20, 'relaxed', undefined, false, { pelvisRotDeg: 8, waistRotDeg: 12, chestRotDeg: 12, torsoYaw: 0.24 }),
      // F6: Deep heavy landing absorption
      kf(2.8, 15.2, 28, -14, 0.4, 0.6, 0, false, -36, 36, -28, 40, 48, 88, 36, 82, 0, 2, 'open_spread'),
    ],
  },

  // ==========================================================================
  // BOARD 04: TIP, BLOCK, SERVE TOSS
  // ==========================================================================
  {
    id: 'tip',
    poseName: 'spike_tip',
    nameVi: 'Bỏ nhỏ',
    labelEn: 'TIP',
    boardId: 'sheet04',
    rowOneBased: 1,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [80, 75, 55, 75, 90, 110],
    suggestedTotalMs: 485,
    contactPoseFrame: 3,
    noteVi: 'Giả thế đập F1 rồi hãm tốc ở F2, đẩy nhẹ bằng đầu ngón tay tại F3 và thu tay gọn không vung mạnh.',
    frames: [
      // F1: airborne spike-like decoy bow pose
      kf(-2.0, -5.6, -15, -16, -3.0, -0.4, 28, true, -110, 16, -158, 86, -12, 62, -18, 70, 28, 30, 'open_spread'),
      // F2: slow arm forward, relax open fingers, elbow remains gently bent
      kf(1.0, -5.2, 2, -14, -0.4, 0.2, 28, true, -38, 32, -138, 38, 12, 40, -4, 46, 24, 26, 'cupped_set'),
      // F3: CONTACT — delicate fingertip touch on underside/back of ball above forehead
      kf(2.8, -4.8, 8, -16, 1.4, 0.4, 26, true, -28, 42, -144, 28, 16, 34, -2, 40, 22, 24, 'cupped_set', { x: 26, y: -112 }),
      // F4: soft wrist extension, ball departs short distance down-right, controlled arm
      kf(3.0, -3.8, 10, -14, 1.2, 0.4, 22, true, -20, 44, -128, 22, 14, 30, -2, 36, 20, 22, 'open_spread', { x: 46, y: -104 }),
      // F5: arm retracts smoothly while descending upright
      kf(1.8, -1.6, 8, -8, 0.4, 0.2, 12, true, -18, 46, -42, 54, 14, 26, 2, 30, 14, 16, 'relaxed'),
      // F6: stable knee-bend grounded landing
      kf(1.2, 9.6, 14, -8, 0.1, 0.3, 0, false, -20, 44, -24, 42, 34, 62, 20, 56, 0, 2, 'relaxed'),
    ],
  },
  {
    id: 'block',
    poseName: 'block',
    nameVi: 'Chắn',
    labelEn: 'BLOCK',
    boardId: 'sheet04',
    rowOneBased: 2,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [70, 90, 70, 90, 90, 110],
    suggestedTotalMs: 520,
    contactPoseFrame: 4,
    noteVi: 'Giữ đỉnh chắn F4 chỉ khi còn ở trên không; tiếp đất tự động về F6 và không nổ VFX nếu chắn trượt bóng.',
    frames: [
      // F1: grounded ready facing right, both hands near chest palms forward
      kf(1.0, 5.2, 10, -8, 0, 0.2, 0, false, -46, 88, -50, 86, 24, 40, 4, 34, 0, 0, 'open_spread'),
      // F2: deep preload knee bend, palms rising in front of chest
      kf(1.4, 11.8, 16, -12, 0, 0.4, 0, false, -58, 92, -62, 90, 38, 70, 18, 64, 0, 2, 'open_spread'),
      // F3: rising straight vertical jump, BOTH elbows extending above head
      kf(1.4, -3.5, 4, -10, 0, 0.1, 20, true, -154, 12, -150, 14, 12, 22, -2, 26, 26, 28, 'open_spread'),
      // F4: PEAK BLOCK / CONTACT — highest airborne vertical wall, both arms straight overhead reaching slightly right
      kf(2.2, -5.8, 6, -12, 0, 0.2, 32, true, -162, 4, -158, 4, 8, 14, -4, 16, 28, 28, 'open_spread', { x: 26, y: -124 }),
      // F5: descending with subtle back-turn pivot away from net tape
      kf(1.6, -1.8, 8, -8, -1.0, 0.2, 14, true, -138, 24, -132, 26, 16, 28, 4, 32, 16, 18, 'open_spread', undefined, false, { torsoYaw: -0.25 }),
      // F6: grounded deep stable knee-bend landing with slight back-turn pivot
      kf(1.4, 11.2, 16, -10, -1.2, 0.3, 0, false, -50, 86, -54, 84, 38, 68, 20, 62, 0, 2, 'open_spread', undefined, false, { torsoYaw: -0.32 }),
    ],
  },
  {
    id: 'serve_toss',
    poseName: 'serve_toss',
    nameVi: 'Tung giao bóng',
    labelEn: 'SERVE TOSS',
    boardId: 'sheet04',
    rowOneBased: 3,
    loop: false,
    holdLast: true,
    suggestedFrameHoldMs: [100, 100, 65, 100, 100, 80],
    suggestedTotalMs: 545,
    contactPoseFrame: null,
    noteVi: 'Thả bóng tại F3; F6 vào thế nạp tay đập giao bóng, nối liền sang Serve Hit giữ nguyên quỹ đạo bóng thật.',
    frames: [
      // F1: grounded staggered feet, left (near) hand supports ball at waist, right relaxed
      kf(0.6, 2.2, 4, -4, -0.4, 0.2, 0, false, -46, 38, 12, 22, 16, 18, -10, 14, 0, 0, 'open_spread', { x: 28, y: -56 }),
      // F2: left arm rises from shoulder, ball in palm at chest level, slight knee flex
      kf(0.8, 2.8, 2, -10, -0.6, 0.2, 0, false, -74, 24, 22, 26, 18, 22, -10, 18, 0, 0, 'open_spread', { x: 32, y: -74 }),
      // F3: RELEASE — ball released vertically from fingertips near face height, right elbow begins drawing back
      kf(0.4, 0.6, -4, -20, -1.4, 0.0, 0, false, -114, 14, 46, 48, 14, 16, -12, 14, 0, 4, 'open_spread', { x: 30, y: -102 }),
      // F4: ball rising with clear gap above fingertips, left arm aims up, right elbow draws back
      kf(0.2, 0.2, -8, -26, -2.0, -0.2, 0, false, -132, 10, 62, 74, 14, 16, -14, 16, 0, 6, 'open_spread', { x: 34, y: -124 }),
      // F5: ball near apex high/right, weight shifts into approach, right arm cocks up behind shoulder
      kf(1.0, 1.4, -6, -24, -2.6, 0.2, 0, false, -126, 12, -148, 78, 20, 24, -14, 20, 0, 8, 'open_spread', { x: 40, y: -136 }),
      // F6: fully loaded serve-ready pose (blends cleanly into Serve Hit F1!)
      kf(1.8, 2.6, -4, -20, -3.2, 0.4, 0, false, -118, 14, -158, 86, 24, 28, -16, 22, 0, 10, 'open_spread', { x: 42, y: -124 }),
    ],
  },

  // ==========================================================================
  // BOARD 05: SERVE HIT, SKILL SPIKE, SKILL SET
  // ==========================================================================
  {
    id: 'serve_hit',
    poseName: 'serve_hit',
    nameVi: 'Đánh giao bóng',
    labelEn: 'SERVE HIT',
    boardId: 'sheet05',
    rowOneBased: 1,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [85, 70, 35, 45, 100, 110],
    suggestedTotalMs: 445,
    contactPoseFrame: 3,
    noteVi: 'Tiếp nối ngay sau Serve Toss F6; F3 đánh tiếp xúc bóng cao trên không bằng lòng bàn tay mở phẳng.',
    frames: [
      // F1: staggered stance, hitting elbow already cocked behind head, left arm aiming up (no ball back in hand!)
      kf(1.8, 3.2, -6, -18, -3.2, 0.4, 0, false, -122, 12, -160, 86, 24, 30, -16, 24, 0, 10, 'open_spread'),
      // F2: takeoff upward extension, feet leave floor, elbow whips high
      kf(2.4, -3.4, -2, -16, -1.6, 0.2, 16, true, -134, 10, -154, 72, 14, 28, -8, 36, 26, 28, 'open_spread'),
      // F3: CONTACT — airborne full hitting arm high up-right, palm meets rear upper surface of ball
      kf(5.2, -5.0, 16, -16, 3.2, 0.8, 26, true, 26, 46, -142, 6, 22, 30, -8, 42, 24, 26, 'flat_strike', { x: 30, y: -116 }),
      // F4: ball departed forward-right, wrist snaps and arm sweeps down across torso
      kf(5.6, -2.8, 22, -14, 3.0, 0.8, 20, true, 40, 52, -76, 18, 24, 32, -4, 38, 20, 22, 'flat_strike', { x: 54, y: -110 }),
      // F5: descend with both arms relaxed and knees preparing to land
      kf(2.4, -0.8, 12, -8, 0.8, 0.2, 10, true, -16, 34, -28, 30, 16, 26, 2, 30, 14, 16, 'relaxed'),
      // F6: grounded stable bent-knee landing
      kf(1.4, 8.6, 14, -8, 0.2, 0.3, 0, false, -18, 44, -22, 42, 32, 56, 18, 50, 0, 2, 'relaxed'),
    ],
  },
  {
    id: 'skill_spike',
    poseName: 'skill_impact',
    nameVi: 'Kỹ năng Spike',
    labelEn: 'SKILL SPIKE',
    boardId: 'sheet05',
    rowOneBased: 2,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [110, 70, 90, 35, 65, 120],
    suggestedTotalMs: 490,
    contactPoseFrame: 4,
    noteVi: 'Độ đàn hồi lớn hơn Đập thường: F1 nhún cực sâu → F3 căng cung xoắn tối đa → F4 vươn chạm bóng cực đại.',
    frames: [
      // F1: grounded deep low anticipation, both hands swept far back
      kf(3.0, 16.0, 30, -18, 0.2, 0.8, 0, false, 68, 14, 62, 18, 50, 94, 34, 86, 0, 4, 'open_spread'),
      // F2: explosive rising jump, non-hitting left arm pointing high up, hitting elbow cocking back
      kf(0.6, -4.4, -10, -16, -2.4, -0.2, 22, true, -142, 8, -154, 80, -4, 44, -14, 54, 28, 30, 'open_spread'),
      // F3: airborne maximum loaded bow twist, chest wide open, hitting elbow high bent behind head
      kf(-3.4, -6.8, -26, -22, -4.4, -0.8, 34, true, -138, 8, -168, 92, -22, 78, -24, 88, 32, 34, 'open_spread'),
      // F4: CONTACT — maximum reach palm touches ball high above shoulder, explosive torso untwist
      kf(6.4, -6.4, 24, -16, 4.2, 1.0, 32, true, 52, 64, -138, 4, 26, 36, -6, 48, 26, 28, 'flat_strike', { x: 32, y: -122 }),
      // F5: strong downward follow-through chest folds & arm crosses below opposite shoulder, ball steep down-right
      kf(6.6, -2.4, 36, -18, 3.8, 1.0, 18, true, 48, 56, -44, 16, 26, 42, 4, 48, 18, 20, 'flat_strike', { x: 48, y: -56 }),
      // F6: grounded deep braced landing absorbing full skill force
      kf(2.6, 14.4, 24, -12, 0.4, 0.5, 0, false, -34, 38, -26, 42, 46, 84, 34, 78, 0, 2, 'open_spread'),
    ],
  },
  {
    id: 'skill_set',
    poseName: 'skill_tempo',
    nameVi: 'Kỹ năng Set',
    labelEn: 'SKILL SET',
    boardId: 'sheet05',
    rowOneBased: 3,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [90, 90, 45, 70, 90, 110],
    suggestedTotalMs: 495,
    contactPoseFrame: 3,
    noteVi: 'Chuyền nhảy trên không chuẩn xác: F3 tiếp xúc đầu ngón tay trên trán khi đang bay, F4 duỗi bung toàn thân đẩy bóng.',
    frames: [
      // F1: low ready with hands at chest height
      kf(1.2, 8.8, 14, -14, 0.2, 0.4, 0, false, -46, 80, -52, 76, 34, 60, 14, 52, 0, 2, 'cupped_set'),
      // F2: dip & spring upward, bringing both hands above forehead, elbows flexed
      kf(1.0, 2.6, 2, -24, 0.4, 0.2, 8, true, -122, 66, -128, 62, 22, 44, 4, 42, 22, 24, 'cupped_set'),
      // F3: airborne CONTACT — ball touching both sets of fingertips above forehead, elbows slightly flexed
      kf(1.2, -3.6, -6, -30, 0.5, 0.2, 24, true, -138, 48, -142, 46, 18, 38, 0, 40, 26, 28, 'cupped_set', { x: 20, y: -120 }),
      // F4: airborne full elbow & knee extension projecting ball high forward-up
      kf(2.0, -5.2, -10, -24, 0.4, 0.2, 28, true, -150, 8, -146, 10, 8, 16, -6, 18, 28, 28, 'open_spread', { x: 38, y: -132 }),
      // F5: controlled descent, wrists relaxed outward, arms lower gently
      kf(1.4, -1.4, 4, -12, 0.2, 0.2, 12, true, -96, 30, -90, 32, 18, 30, 4, 34, 16, 18, 'open_spread'),
      // F6: stable low grounded ready stance
      kf(1.0, 7.6, 14, -10, 0, 0.3, 0, false, -34, 58, -38, 54, 30, 52, 12, 46, 0, 2, 'cupped_set'),
    ],
  },

  // ==========================================================================
  // BOARD 06: SKILL BLOCK, WIN, LOSE
  // ==========================================================================
  {
    id: 'skill_block',
    poseName: 'skill_wall',
    nameVi: 'Kỹ năng Block',
    labelEn: 'SKILL BLOCK',
    boardId: 'sheet06',
    rowOneBased: 1,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [100, 70, 80, 100, 85, 120],
    suggestedTotalMs: 555,
    contactPoseFrame: 4,
    noteVi: 'Chắn tường hai tay cường độ cao: F1 khụy sâu → F4 vươn cực đại ép cổ tay khóa bóng → F6 hạ trụ sâu vững chắc.',
    frames: [
      // F1: very low braced anticipation, deep knee bend, hands beside chest
      kf(1.8, 14.5, 22, -14, 0, 0.5, 0, false, -52, 92, -56, 90, 44, 82, 26, 76, 0, 2, 'open_spread'),
      // F2: forceful takeoff full extension, arms drive overhead, heels lifting
      kf(1.4, -2.4, 2, -12, 0, 0.1, 14, true, -138, 16, -134, 18, 10, 26, -4, 28, 28, 30, 'open_spread'),
      // F3: rising straight, arms almost extended up & slightly right, fingers spread
      kf(1.8, -5.0, 2, -14, 0, 0.1, 28, true, -156, 8, -152, 10, 8, 18, -4, 20, 28, 28, 'open_spread'),
      // F4: PEAK CONTACT — highest jump, BOTH hands straight overhead & forward pressing ball
      kf(2.6, -7.2, 6, -14, 0, 0.2, 36, true, -160, 2, -156, 2, 6, 12, -4, 14, 30, 30, 'open_spread', { x: 26, y: -130 }),
      // F5: descending, slight recoil at wrists/elbows while ball plunges down-right
      kf(2.0, -2.8, 10, -10, 0, 0.2, 18, true, -134, 22, -128, 24, 14, 26, 2, 30, 18, 20, 'open_spread', { x: 46, y: -88 }),
      // F6: deep controlled feet-planted landing, hands return chest height
      kf(1.8, 13.4, 20, -12, 0, 0.4, 0, false, -52, 88, -56, 86, 42, 78, 24, 72, 0, 2, 'open_spread'),
    ],
  },
  {
    id: 'win',
    poseName: 'win',
    nameVi: 'Thắng',
    labelEn: 'WIN',
    boardId: 'sheet06',
    rowOneBased: 2,
    loop: false,
    holdLast: true,
    suggestedFrameHoldMs: [100, 100, 120, 140, 220, 300],
    suggestedTotalMs: 980,
    contactPoseFrame: null,
    noteVi: 'Ăn mừng 6 nhịp kết thúc giữ tư thế F6 tự tin đến khi bắt đầu pha bóng tiếp theo.',
    frames: [
      // F1: ready stance notices victory, head lifts
      kf(0.6, 3.2, 8, -8, -0.2, 0.2, 0, false, -18, 46, -24, 42, 18, 24, -8, 18, 0, 0, 'relaxed'),
      // F2: small knee dip, both fists clench near waist
      kf(1.0, 7.6, 10, -10, 0.2, 0.3, 0, false, -26, 98, -32, 96, 28, 46, 6, 40, 0, 2, 'fist'),
      // F3: little joyful hop, BOTH fists pump up near shoulder height, feet off floor
      kf(1.2, -3.2, -4, -14, 0.4, 0, 14, true, -66, 114, -76, 110, 18, 46, -6, 52, 26, 28, 'fist'),
      // F4: land lightly, one arm/fist raised high, other fist confident by waist
      kf(1.0, 1.0, -4, -12, -1.0, 0.3, 0, false, -24, 102, -152, 16, 18, 18, -14, 14, 0, 0, 'fist'),
      // F5: triumphant upright 3/4 chest turn toward camera/teammates, far fist high, near hand on hip
      kf(0.6, 0.2, -6, -12, 2.2, 0.6, 0, false, 24, 104, -158, 12, 16, 12, -12, 10, 0, 0, 'fist', undefined, false, { torsoYaw: 0.55 }),
      // F6: confident 3/4 victory hold facing teammates/camera
      kf(0.6, 0.8, -3, -8, 1.8, 0.4, 0, false, 22, 98, -74, 98, 16, 14, -12, 12, 0, 0, 'fist', undefined, false, { torsoYaw: 0.48 }),
    ],
  },
  {
    id: 'lose',
    poseName: 'lose',
    nameVi: 'Thua',
    labelEn: 'LOSE',
    boardId: 'sheet06',
    rowOneBased: 3,
    loop: false,
    holdLast: true,
    suggestedFrameHoldMs: [120, 140, 160, 200, 220, 300],
    suggestedTotalMs: 1140,
    contactPoseFrame: null,
    noteVi: 'Tiếc nuối chừng mực 6 nhịp: rũ vai → thoáng đưa tay chạm trán (F4) → chống gối → đứng trầm tĩnh giữ F6.',
    frames: [
      // F1: upright ready recognizes loss, hands begin lowering
      kf(0.4, 1.4, 4, 4, 0, 0.1, 0, false, -14, 34, -18, 30, 14, 16, -8, 14, 0, 0, 'relaxed'),
      // F2: shoulders sag and head tilts slightly down
      kf(0.8, 3.2, 10, 14, 0, 0.2, 0, false, -8, 22, -10, 20, 16, 22, -6, 18, 0, 0, 'relaxed'),
      // F3: arms hang loosely, torso slumps forward slightly, feet grounded
      kf(1.4, 5.4, 17, 22, 0, 0.3, 0, false, -4, 14, -6, 14, 18, 28, -4, 24, 0, 0, 'relaxed'),
      // F4: one hand briefly touches forehead/temple in frustration while other hangs
      kf(1.2, 4.8, 14, 20, -0.8, 0.2, 0, false, -4, 16, -104, 126, 16, 24, -6, 20, 0, 0, 'open_spread'),
      // F5: hand drops, both hands rest just above knees, torso bent forward, head down
      kf(2.4, 10.2, 30, 24, 0, 0.5, 0, false, -12, 16, -16, 16, 28, 46, 8, 40, 0, 0, 'open_spread'),
      // F6: subdued dignified standing recovery hold, shoulders low, head down
      kf(1.0, 4.2, 12, 22, 0, 0.2, 0, false, -4, 14, -6, 14, 14, 20, -6, 18, 0, 0, 'relaxed'),
    ],
  },

  // ==========================================================================
  // BOARD 07: APPROACH CHARGE, RUN BACK-TURN, LAND RECOVER
  // ==========================================================================
  {
    id: 'approach_charge',
    poseName: 'approach_charge',
    nameVi: 'Nạp đà nhảy',
    labelEn: 'APPROACH CHARGE',
    boardId: 'sheet07',
    rowOneBased: 1,
    loop: false,
    holdLast: true,
    suggestedFrameHoldMs: [60, 65, 70, 80, 90, 120],
    suggestedTotalMs: 485,
    contactPoseFrame: null,
    noteVi: 'Hạ gối sâu, kéo 2 tay ra sau tối đa giữ thế nạp lực chờ bung Boom Jump.',
    frames: [
      kf(1.4, 6.5, 16, -10, 0, 0.3, 0, false, 24, 28, 20, 30, 30, 52, 14, 44, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 4, waistRotDeg: 6, chestRotDeg: 6 }),
      kf(2.2, 11.0, 22, -14, 0, 0.5, 0, false, 48, 20, 42, 22, 40, 74, 24, 66, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 6, waistRotDeg: 8, chestRotDeg: 8 }),
      kf(2.8, 15.0, 27, -17, 0.2, 0.6, 0, false, 64, 14, 58, 16, 46, 88, 32, 80, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 7, waistRotDeg: 10, chestRotDeg: 10, torsoYaw: 0.08 }),
      kf(3.0, 17.2, 30, -19, 0.3, 0.7, 0, false, 72, 12, 66, 14, 50, 96, 36, 88, 0, 4, 'open_spread', undefined, false, { pelvisRotDeg: 8, waistRotDeg: 11, chestRotDeg: 11, torsoYaw: 0.12 }),
      kf(3.2, 18.0, 32, -20, 0.3, 0.8, 0, false, 76, 10, 70, 12, 52, 100, 38, 92, 0, 4, 'open_spread', undefined, false, { pelvisRotDeg: 8, waistRotDeg: 12, chestRotDeg: 12, torsoYaw: 0.14 }),
      kf(3.0, 17.6, 31, -19, 0.3, 0.7, 0, false, 74, 12, 68, 14, 51, 98, 37, 90, 0, 4, 'open_spread', undefined, false, { pelvisRotDeg: 8, waistRotDeg: 11.5, chestRotDeg: 11.5, torsoYaw: 0.12 }),
    ],
  },
  {
    id: 'run_back_turn',
    poseName: 'run_back_turn',
    nameVi: 'Quay lưng chạy lùi',
    labelEn: 'RUN BACK-TURN',
    boardId: 'sheet07',
    rowOneBased: 2,
    loop: true,
    holdLast: false,
    suggestedFrameHoldMs: [65, 55, 65, 65, 55, 65],
    suggestedTotalMs: 370,
    contactPoseFrame: null,
    noteVi: 'Quay lưng về phía camera (torsoYaw = -0.85) khoe số áo chạy nước rút cứu bóng sâu cuối sân.',
    frames: [
      kf(-2.4, 1.0, -12, 6, -3.2, -0.6, 0, false, -48, 86, 38, 76, -24, 52, 38, 18, 26, -6, 'fist', undefined, false, { pelvisRotDeg: -3, waistRotDeg: -4.5, chestRotDeg: -4.5, torsoYaw: -0.85 }),
      kf(-2.0, 3.2, -11, 5, -2.8, -0.2, 0, false, -14, 90, 10, 86, 18, 102, 14, 32, 26, 0, 'fist', undefined, false, { pelvisRotDeg: -3, waistRotDeg: -4, chestRotDeg: -4, torsoYaw: -0.82 }),
      kf(-2.8, -1.6, -13, 7, -3.4, 0.4, 5, false, 40, 82, -52, 94, 48, 96, -24, 22, 24, 30, 'fist', undefined, false, { pelvisRotDeg: -3.5, waistRotDeg: -4.5, chestRotDeg: -5, torsoYaw: -0.88 }),
      kf(-2.4, 1.0, -12, 6, -3.0, 0.6, 0, false, 38, 76, -48, 86, 38, 18, -24, 52, -6, 26, 'fist', undefined, false, { pelvisRotDeg: -3, waistRotDeg: -4.5, chestRotDeg: -4.5, torsoYaw: -0.85 }),
      kf(-2.0, 3.2, -11, 5, -2.6, 0.2, 0, false, 10, 86, -14, 90, 14, 32, 18, 102, 0, 26, 'fist', undefined, false, { pelvisRotDeg: -3, waistRotDeg: -4, chestRotDeg: -4, torsoYaw: -0.82 }),
      kf(-2.8, -1.6, -13, 7, -3.2, -0.4, 5, false, -52, 94, 40, 82, -24, 22, 48, 96, 30, 24, 'fist', undefined, false, { pelvisRotDeg: -3.5, waistRotDeg: -4.5, chestRotDeg: -5, torsoYaw: -0.88 }),
    ],
  },
  {
    id: 'land_recover',
    poseName: 'land_recover',
    nameVi: 'Tiếp đất đệm gối',
    labelEn: 'LAND RECOVER',
    boardId: 'sheet07',
    rowOneBased: 3,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [40, 50, 55, 65, 70, 80],
    suggestedTotalMs: 360,
    contactPoseFrame: null,
    noteVi: 'Nhịp đệm ~0.15s khuỵu gối hấp thụ lực khi tiếp đất cao hoặc chống tay bật dậy mượt sau Dive.',
    frames: [
      kf(2.4, 8.0, 18, -10, 0.2, 0.4, 0, false, -32, 40, -24, 42, 34, 60, 20, 54, 4, 4, 'open_spread', undefined, false, { pelvisRotDeg: 5, waistRotDeg: 6.5, chestRotDeg: 6.5 }),
      kf(3.2, 15.8, 27, -16, 0.4, 0.7, 0, false, -42, 32, -36, 36, 48, 90, 36, 82, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 7, waistRotDeg: 10, chestRotDeg: 10, torsoYaw: 0.1 }),
      kf(2.8, 14.0, 24, -14, 0.3, 0.6, 0, false, -36, 38, -30, 40, 44, 82, 32, 74, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 6, waistRotDeg: 9, chestRotDeg: 9 }),
      kf(1.8, 9.0, 16, -10, 0.1, 0.4, 0, false, -26, 44, -24, 44, 32, 54, 16, 46, 0, 0, 'relaxed'),
      kf(1.0, 4.8, 11, -7, 0, 0.2, 0, false, -18, 48, -22, 44, 22, 32, 0, 26, 0, 0, 'relaxed'),
      kf(0.6, 3.2, 8, -5, -0.2, 0.2, 0, false, -14, 48, -22, 42, 18, 24, -10, 18, 0, 0, 'relaxed'),
    ],
  },

  // ==========================================================================
  // BOARD 08: RECEIVE KNOCKBACK, JUMP SET, BLOCK IMPACT
  // ==========================================================================
  {
    id: 'receive_knockback',
    poseName: 'receive_knockback',
    nameVi: 'Trượt lùi đỡ nặng',
    labelEn: 'RECEIVE KNOCKBACK',
    boardId: 'sheet08',
    rowOneBased: 1,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [40, 55, 65, 75, 80, 90],
    suggestedTotalMs: 405,
    contactPoseFrame: 3,
    noteVi: 'Trượt lùi & bật ngửa thân khi đỡ cú đập uy lực hoặc vỡ Shield, tạo cảm giác nặng bóng cực đã.',
    frames: [
      kf(-2.0, 14.0, 14, -12, 0.4, -0.4, 0, false, -66, 8, -62, 8, 42, 74, 14, 66, -10, 8, 'fist', undefined, false, { pelvisRotDeg: 4, waistRotDeg: 5, chestRotDeg: 5, torsoYaw: 0.2 }),
      kf(-5.5, 13.5, -6, 6, 0.8, -1.2, 0, false, -84, 24, -78, 26, 36, 66, -6, 56, -18, 14, 'open_spread', undefined, false, { pelvisRotDeg: 2, waistRotDeg: -3, chestRotDeg: -5, torsoYaw: 0.34 }),
      kf(-8.0, 12.0, -16, 14, 1.2, -1.8, 0, false, -96, 42, -88, 44, 28, 56, -18, 46, -22, 18, 'open_spread', undefined, false, { pelvisRotDeg: -2, waistRotDeg: -6, chestRotDeg: -8, torsoYaw: 0.42 }),
      kf(-6.0, 13.0, -8, 8, 0.6, -1.2, 0, false, -68, 48, -60, 50, 34, 64, -8, 54, -14, 10, 'open_spread', undefined, false, { pelvisRotDeg: 0, waistRotDeg: -3, chestRotDeg: -5, torsoYaw: 0.25 }),
      kf(-2.5, 9.0, 6, -4, 0.2, -0.4, 0, false, -34, 48, -32, 46, 28, 46, 2, 38, -4, 4, 'relaxed'),
      kf(0.6, 3.6, 9, -5.5, 0, 0.2, 0, false, -16, 46, -24, 42, 19, 26, -9, 20, 0, 0, 'relaxed'),
    ],
  },
  {
    id: 'jump_set',
    poseName: 'jump_set',
    nameVi: 'Nhảy chuyền 2 ngược',
    labelEn: 'JUMP BACK SET',
    boardId: 'sheet08',
    rowOneBased: 2,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [55, 65, 45, 65, 80, 90],
    suggestedTotalMs: 400,
    contactPoseFrame: 3,
    noteVi: 'Nhảy chuyền 2 ngược qua đầu (khớp ảnh mẫu): F1 nạp đà → F2 bật vươn tay → F3 đón bóng trên trán → F4 ưỡn lưng đẩy ngược → F5 duỗi tay sau đầu → F6 tiếp đất.',
    frames: [
      // F1: Low squat crouch, both arms swept back for explosive takeoff
      kf(2.0, 14.5, 26, -15, 0.2, 0.4, 0, false, 58, 18, 52, 20, 44, 84, 30, 76, 0, 4, 'open_spread', undefined, false, { pelvisRotDeg: 7, waistRotDeg: 9, chestRotDeg: 10 }),
      // F2: Explosive vertical rise, arms reaching high up-forward, toes pointed
      kf(1.0, -3.5, -4, -22, 0.4, 0.1, 20, true, -142, 16, -138, 18, 12, 34, -2, 38, 36, 38, 'open_spread', undefined, false, { pelvisRotDeg: -1, waistRotDeg: -1.5, chestRotDeg: -1.5, torsoYaw: 0.16 }),
      // F3: CONTACT — high overhead cupped hands catch ball above forehead while airborne
      kf(0.6, -6.4, -8, -28, 0.6, 0, 32, true, -148, 52, -144, 48, 14, 42, -4, 48, 38, 40, 'cupped_set', { x: 18, y: -128 }, false, { pelvisRotDeg: -2, waistRotDeg: -3, chestRotDeg: -3, torsoYaw: 0.22, leftHandRotDeg: -16, rightHandRotDeg: -16 }),
      // F4: BACKWARD OVER HER HEAD — 3-segment spine arches sharply backward pushing ball behind head!
      kf(-2.4, -6.0, -34, -32, -0.8, -0.5, 30, true, -196, 36, -190, 38, -6, 38, -14, 46, 36, 38, 'cupped_set', { x: -18, y: -130 }, false, { pelvisRotDeg: -6, waistRotDeg: -12, chestRotDeg: -16, torsoYaw: -0.22, leftHandRotDeg: -26, rightHandRotDeg: -26 }),
      // F5: Arms fully extended backward-upward releasing back-set while airborne
      kf(-3.0, -4.4, -28, -24, -0.6, -0.5, 22, true, -214, 10, -208, 12, -2, 30, -10, 36, 30, 32, 'open_spread', { x: -46, y: -116 }, false, { pelvisRotDeg: -5, waistRotDeg: -10, chestRotDeg: -13, torsoYaw: -0.18, leftHandRotDeg: 14, rightHandRotDeg: 14 }),
      // F6: Smooth cushioned landing back into athletic ready stance
      kf(1.6, 8.8, 18, -12, 0.2, 0.3, 0, false, -26, 34, -28, 32, 32, 54, 10, 46, 0, 2, 'open_spread'),
    ],
  },
  {
    id: 'block_impact',
    poseName: 'block_impact',
    nameVi: 'Chắn sập / Phá chắn',
    labelEn: 'BLOCK IMPACT',
    boardId: 'sheet08',
    rowOneBased: 3,
    loop: false,
    holdLast: false,
    suggestedFrameHoldMs: [48, 40, 55, 65, 85, 95],
    suggestedTotalMs: 388,
    contactPoseFrame: 3,
    noteVi: 'Chắn lưới chuẩn ảnh mẫu: F1 hạ gối tay thủ ngực → F2 bật thẳng vươn 2 tay → F3 vách chắn đón bóng → F4 gập cổ tay ép bóng xuống → F5 hạ gối thu tay → F6 tiếp đất thủ vững.',
    frames: [
      // F1: Deep crouch preload, both hands up in front of chest/face
      kf(1.4, 12.0, 20, -14, 0.2, 0.3, 0, false, -66, 72, -62, 70, 40, 74, 18, 66, 0, 2, 'open_spread', undefined, false, { pelvisRotDeg: 5, waistRotDeg: 7, chestRotDeg: 8, torsoYaw: 0.14 }),
      // F2: Tall vertical takeoff, both arms shooting straight overhead
      kf(1.2, -3.5, -2, -14, 0.3, 0.1, 22, true, -162, 10, -158, 12, 10, 20, -2, 24, 34, 36, 'open_spread', undefined, false, { torsoYaw: 0.2 }),
      // F3: CONTACT — full vertical wall at apex, palms open & firm meeting spike
      kf(2.4, -6.2, 4, -14, 0.4, 0.2, 34, true, -160, 4, -156, 4, 8, 14, -4, 18, 34, 34, 'open_spread', { x: 26, y: -130 }, false, { pelvisRotDeg: 1, waistRotDeg: 1.5, chestRotDeg: 1.5, torsoYaw: 0.24, leftHandRotDeg: 10, rightHandRotDeg: 10 }),
      // F4: SHUT-DOWN PRESS — wrists snap sharply downward (+42 deg) stuffing ball straight to opponent floor!
      kf(4.4, -5.2, 14, -14, 0.8, 0.4, 28, true, -140, 6, -136, 6, 14, 22, 0, 26, 28, 30, 'flat_strike', { x: 34, y: -116 }, false, { pelvisRotDeg: 3, waistRotDeg: 5, chestRotDeg: 6, torsoYaw: 0.3, leftHandRotDeg: 42, rightHandRotDeg: 42 }),
      // F5: Controlled landing descent — knees flex forward, both arms lower cleanly in front
      kf(2.4, 9.2, 22, -14, 0.3, 0.4, 4, false, -58, 28, -52, 30, 36, 64, 12, 56, 0, 4, 'open_spread', undefined, false, { torsoYaw: 0.12 }),
      // F6: Stable athletic ready landing
      kf(1.8, 6.2, 20, -13, 0.2, 0.3, 0, false, -26, 30, -30, 28, 28, 38, -6, 30, 0, 2, 'open_spread'),
    ],
  },
];

export const ANIMATION_ACTION_BY_ID: Readonly<Record<AnimationActionId, AnimationActionSpec>> =
  ANIMATION_ACTIONS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<AnimationActionId, AnimationActionSpec>
  );

export const ANIMATION_BOARD_BY_ID: Readonly<Record<AnimationBoardId, AnimationBoardMeta>> =
  ANIMATION_BOARDS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<AnimationBoardId, AnimationBoardMeta>
  );

/**
 * Maps any runtime PoseName (including spike/serve variants) to its primary 6-keyframe AnimationActionId.
 */
export function resolveActionIdForPose(pose: PoseName): AnimationActionId | null {
  switch (pose) {
    case 'idle':
      return 'idle';
    case 'run':
      return 'run';
    case 'run_back_turn':
      return 'run_back_turn';
    case 'approach_charge':
      return 'approach_charge';
    case 'jump':
      return 'jump';
    case 'land_recover':
      return 'land_recover';
    case 'receive':
      return 'receive';
    case 'receive_knockback':
      return 'receive_knockback';
    case 'dive':
      return 'dive';
    case 'set':
      return 'set';
    case 'jump_set':
      return 'jump_set';
    case 'spike_windup':
      return 'windup';
    case 'spike_swing':
    case 'spike_cross':
    case 'spike_line':
    case 'spike_quick':
    case 'spike_pipe':
    case 'spike_fast':
    case 'spike_roll':
    case 'spike_follow':
      return 'swing';
    case 'spike_power':
      return 'power';
    case 'spike_tip':
      return 'tip';
    case 'block':
      return 'block';
    case 'block_impact':
      return 'block_impact';
    case 'serve_toss':
      return 'serve_toss';
    case 'serve_hit':
    case 'serve_float':
    case 'serve_jump':
      return 'serve_hit';
    case 'skill_impact':
      return 'skill_spike';
    case 'skill_tempo':
      return 'skill_set';
    case 'skill_wall':
      return 'skill_block';
    case 'win':
      return 'win';
    case 'lose':
      return 'lose';
    default:
      return null;
  }
}

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Computes eased local blend weight between frame `idx` and `nextIdx` honoring the chosen interpolation mode:
 * - `'stepped'`: crisp discrete keyframe hold (0)
 * - `'smooth'`: continuous smoothstep 60Hz easing
 * - `'smooth_snap'`: smooth 60Hz easing with sharp snap-in to contactPoseFrame (F3/F4) and brief micro-hold beat
 */
function computeSegmentBlend(
  localT: number,
  idx0: number,
  nextIdx0: number,
  contactPoseFrame: 3 | 4 | null,
  mode: AnimationInterpMode,
  actionId?: AnimationActionId
): { blend: number; isContactBeat: boolean } {
  const t = clamp01(localT);
  if (mode === 'stepped') {
    return {
      blend: 0,
      isContactBeat: contactPoseFrame !== null && idx0 === contactPoseFrame - 1,
    };
  }
  if (actionId === 'run' || actionId === 'run_back_turn') {
    return { blend: acWalkWeight(t), isContactBeat: false };
  }
  if (actionId === 'land_recover') {
    return { blend: Math.max(0, Math.min(1.06, acBackOvershoot(t, 0.85))), isContactBeat: false };
  }
  if (mode === 'smooth' || contactPoseFrame === null) {
    return {
      blend: smoothstep(t),
      isContactBeat: contactPoseFrame !== null && idx0 === contactPoseFrame - 1 && t < 0.55,
    };
  }

  const contactIdx0 = contactPoseFrame - 1;
  const holdBias = CONFIG.animation.contactHoldBias;
  const approachPow = CONFIG.animation.contactApproachPower;
  const followPow = CONFIG.animation.followThroughEasePower;

  // Approaching contact frame (e.g. F2 -> F3): explosive The-Spike ac_fast_to_slow whip!
  if (nextIdx0 === contactIdx0) {
    const isWhipAction =
      actionId === 'swing' ||
      actionId === 'power' ||
      actionId === 'skill_spike' ||
      actionId === 'block_impact';
    const snapped = isWhipAction ? acFastToSlow(t, 3.2) : 1 - Math.pow(1 - t, approachPow);
    return { blend: snapped, isContactBeat: snapped > 0.88 };
  }

  // Leaving contact frame (e.g. F3 -> F4 or F4 -> F5): hold peak contact cleanly for `holdBias`, then whip out
  if (idx0 === contactIdx0) {
    if (t <= holdBias) {
      return { blend: 0, isContactBeat: true };
    }
    const rem = (t - holdBias) / Math.max(0.001, 1 - holdBias);
    const outT = Math.pow(clamp01(rem), 1 / followPow);
    return { blend: outT, isContactBeat: false };
  }

  return { blend: smoothstep(t), isContactBeat: false };
}

/**
 * Samples a discrete keyframe (0..5) directly into `out` (Zero-GC).
 */
export function writeDiscreteKeyframePose(
  actionId: AnimationActionId,
  frameIndex0: number,
  out: SampledKeyframePose
): SampledKeyframePose {
  const spec = ANIMATION_ACTION_BY_ID[actionId];
  const idx = Math.max(0, Math.min(5, Math.floor(frameIndex0)));
  const f = spec.frames[idx];
  out.torsoX = f.torsoX;
  out.torsoY = f.torsoY;
  out.torsoRot = f.torsoRotDeg * DEG2RAD;
  out.pelvisRot = (f.pelvisRotDeg ?? f.torsoRotDeg * 0.25) * DEG2RAD;
  out.waistRot = (f.waistRotDeg ?? f.torsoRotDeg * 0.35) * DEG2RAD;
  out.chestRot = (f.chestRotDeg ?? f.torsoRotDeg * 0.40) * DEG2RAD;
  out.torsoYaw = f.torsoYaw ?? 0;
  out.headRot = f.headRotDeg * DEG2RAD;
  out.torsoTwist = f.torsoTwist;
  out.hipShiftX = f.hipShiftX;
  out.previewLiftPx = f.previewLiftPx;
  out.airborne = f.airborne;
  out.allowDiveLegs = Boolean(f.allowDiveLegs);
  out.leftShoulderRot = f.leftShoulderDeg * DEG2RAD;
  out.leftElbowBend = f.leftElbowDeg * DEG2RAD;
  out.leftHandRot = (f.leftHandRotDeg ?? 0) * DEG2RAD;
  out.rightShoulderRot = f.rightShoulderDeg * DEG2RAD;
  out.rightElbowBend = f.rightElbowDeg * DEG2RAD;
  out.rightHandRot = (f.rightHandRotDeg ?? 0) * DEG2RAD;
  out.leftHipFlex = f.leftHipDeg * DEG2RAD;
  out.leftKneeBend = f.leftKneeDeg * DEG2RAD;
  out.rightHipFlex = f.rightHipDeg * DEG2RAD;
  out.rightKneeBend = f.rightKneeDeg * DEG2RAD;
  out.leftFootPitch = f.leftFootPitchDeg * DEG2RAD;
  out.rightFootPitch = f.rightFootPitchDeg * DEG2RAD;
  out.handMode = f.handMode;
  out.frameIndex0 = idx;
  out.frameBlendT = 0;
  out.isContactBeat = spec.contactPoseFrame !== null && idx === spec.contactPoseFrame - 1;
  return out;
}

/**
 * Samples an action continuously by fractional keyframe cursor `framePos` in [0, 6) for loops
 * or [0, 5] for one-shots, writing into `out` (Zero-GC).
 */
export function getAnimationAction(actionId: AnimationActionId): AnimationActionSpec {
  return ANIMATION_ACTION_BY_ID[actionId] ?? ANIMATION_ACTION_BY_ID.idle;
}

export function getAnimationBoard(boardId: AnimationBoardId): AnimationBoardMeta {
  return ANIMATION_BOARDS.find((b) => b.id === boardId) ?? ANIMATION_BOARDS[0];
}

export function sampleActionByFrameCursor(
  actionId: AnimationActionId,
  framePos: number,
  mode: AnimationInterpMode,
  out: SampledKeyframePose
): SampledKeyframePose {
  const spec = getAnimationAction(actionId);
  let idx0: number;
  let nextIdx0: number;
  let localT: number;

  if (spec.loop) {
    const wrapped = ((framePos % 6) + 6) % 6;
    idx0 = Math.floor(wrapped) % 6;
    nextIdx0 = (idx0 + 1) % 6;
    localT = wrapped - idx0;
  } else {
    const clamped = Math.max(0, Math.min(5, framePos));
    idx0 = Math.floor(clamped);
    nextIdx0 = Math.min(5, idx0 + 1);
    localT = idx0 === 5 ? 0 : clamped - idx0;
  }

  const a = spec.frames[idx0];
  const b = spec.frames[nextIdx0];
  const { blend, isContactBeat } = computeSegmentBlend(
    localT,
    idx0,
    nextIdx0,
    spec.contactPoseFrame,
    mode,
    actionId
  );

  out.torsoX = lerp(a.torsoX, b.torsoX, blend);
  out.torsoY = lerp(a.torsoY, b.torsoY, blend);
  out.torsoRot = lerp(a.torsoRotDeg, b.torsoRotDeg, blend) * DEG2RAD;
  const aPelvis = a.pelvisRotDeg ?? a.torsoRotDeg * 0.25;
  const bPelvis = b.pelvisRotDeg ?? b.torsoRotDeg * 0.25;
  const aWaist = a.waistRotDeg ?? a.torsoRotDeg * 0.35;
  const bWaist = b.waistRotDeg ?? b.torsoRotDeg * 0.35;
  const aChest = a.chestRotDeg ?? a.torsoRotDeg * 0.40;
  const bChest = b.chestRotDeg ?? b.torsoRotDeg * 0.40;
  out.pelvisRot = lerp(aPelvis, bPelvis, blend) * DEG2RAD;
  out.waistRot = lerp(aWaist, bWaist, blend) * DEG2RAD;
  out.chestRot = lerp(aChest, bChest, blend) * DEG2RAD;
  out.torsoYaw = lerp(a.torsoYaw ?? 0, b.torsoYaw ?? 0, blend);
  out.headRot = lerp(a.headRotDeg, b.headRotDeg, blend) * DEG2RAD;
  out.torsoTwist = lerp(a.torsoTwist, b.torsoTwist, blend);
  out.hipShiftX = lerp(a.hipShiftX, b.hipShiftX, blend);
  out.previewLiftPx = lerp(a.previewLiftPx, b.previewLiftPx, blend);
  out.airborne = blend >= 0.45 ? b.airborne : a.airborne;
  out.allowDiveLegs = Boolean(a.allowDiveLegs || b.allowDiveLegs);
  out.leftShoulderRot = lerp(a.leftShoulderDeg, b.leftShoulderDeg, blend) * DEG2RAD;
  out.leftElbowBend = lerp(a.leftElbowDeg, b.leftElbowDeg, blend) * DEG2RAD;
  out.leftHandRot = lerp(a.leftHandRotDeg ?? 0, b.leftHandRotDeg ?? 0, blend) * DEG2RAD;
  out.rightShoulderRot = lerp(a.rightShoulderDeg, b.rightShoulderDeg, blend) * DEG2RAD;
  out.rightElbowBend = lerp(a.rightElbowDeg, b.rightElbowDeg, blend) * DEG2RAD;
  out.rightHandRot = lerp(a.rightHandRotDeg ?? 0, b.rightHandRotDeg ?? 0, blend) * DEG2RAD;
  out.leftHipFlex = lerp(a.leftHipDeg, b.leftHipDeg, blend) * DEG2RAD;
  out.leftKneeBend = lerp(a.leftKneeDeg, b.leftKneeDeg, blend) * DEG2RAD;
  out.rightHipFlex = lerp(a.rightHipDeg, b.rightHipDeg, blend) * DEG2RAD;
  out.rightKneeBend = lerp(a.rightKneeDeg, b.rightKneeDeg, blend) * DEG2RAD;
  out.leftFootPitch = lerp(a.leftFootPitchDeg, b.leftFootPitchDeg, blend) * DEG2RAD;
  out.rightFootPitch = lerp(a.rightFootPitchDeg, b.rightFootPitchDeg, blend) * DEG2RAD;
  out.handMode = blend >= 0.35 ? b.handMode : a.handMode;
  out.frameIndex0 = blend >= 0.5 ? nextIdx0 : idx0;
  out.frameBlendT = blend;
  out.isContactBeat = isContactBeat;
  return out;
}

/**
 * Samples an action by elapsed time in seconds using the exact weighted per-frame durations
 * from `animation-timing.json` (`suggestedFrameHoldMs`), writing into `out` (Zero-GC).
 */
export function sampleActionByTimeSec(
  actionId: AnimationActionId,
  elapsedSec: number,
  mode: AnimationInterpMode,
  out: SampledKeyframePose,
  loopOverride?: boolean
): SampledKeyframePose {
  const spec = getAnimationAction(actionId);
  const holds = spec.suggestedFrameHoldMs;
  const totalMs = spec.suggestedTotalMs;
  const shouldLoop = loopOverride !== undefined ? loopOverride : spec.loop;

  const rawMs = Math.max(0, elapsedSec * 1000);
  if (!shouldLoop && rawMs >= totalMs) {
    return writeDiscreteKeyframePose(spec.id, 5, out);
  }

  const timeMs = shouldLoop ? rawMs % totalMs : rawMs;
  let accum = 0;
  let idx0 = 0;
  let localT = 0;

  for (let i = 0; i < 6; i++) {
    const dur = holds[i];
    if (timeMs < accum + dur || i === 5) {
      idx0 = i;
      localT = dur > 0 ? clamp01((timeMs - accum) / dur) : 0;
      break;
    }
    accum += dur;
  }

  // For non-looping one-shots, F6 holds its final pose through its hold window
  const frameCursor = !shouldLoop && idx0 === 5 ? 5 : idx0 + localT;
  return sampleActionByFrameCursor(actionId, frameCursor, mode, out);
}

/** Project the authored action into the simulation pose. */
export function projectSampledToBonePose(
  sampled: SampledKeyframePose,
  out: BonePose
): BonePose {
  out.torsoX = sampled.torsoX * 1.15;
  out.torsoY = sampled.torsoY * 0.82;
  out.torsoRot = sampled.torsoRot;
  out.pelvisRot = sampled.pelvisRot;
  out.waistRot = sampled.waistRot;
  out.chestRot = sampled.chestRot;
  out.torsoYaw = sampled.torsoYaw;
  out.headRot = sampled.headRot;
  out.leftShoulderRot = sampled.leftShoulderRot;
  out.leftElbowRot = -sampled.leftElbowBend;
  out.leftHandRot = sampled.leftHandRot;
  out.rightShoulderRot = sampled.rightShoulderRot;
  out.rightElbowRot = -sampled.rightElbowBend;
  out.rightHandRot = sampled.rightHandRot;
  out.leftHipRot = sampled.leftHipFlex;
  out.leftKneeRot = -sampled.leftKneeBend;
  out.leftFootRot = sampled.leftFootPitch;
  out.rightHipRot = sampled.rightHipFlex;
  out.rightKneeRot = -sampled.rightKneeBend;
  out.rightFootRot = sampled.rightFootPitch;
  out.scaleX = 1;
  out.scaleY = 1;
  return out;
}
