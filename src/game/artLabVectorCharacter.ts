// Vector Sample Prototype Rig & Multi-Animation Engine (`src/game/artLabVectorCharacter.ts`).
// Normalized coordinate system (800px canvas height = 1.0, origin top-left) with sleeveless
// smoothed torso, rounded joint caps, secondary hair spring physics, and Nishikawa (#13)
// outfit + spiky hair + anime eye/expression overlays.
// Pure Canvas 2D vector Path2D rendering — zero external assets, zero ctx.shadowBlur.

import { NISHIKAWA_CONFIG } from './config/nishikawa.ts';
import type { ExpressionName, PoseName } from './types.ts';

export type Part = {
  name: string;
  fill: string | null;
  stroke: string | null;
  lw: number;
  d: Array<[string, ...number[]]>;
};

const NV = NISHIKAWA_CONFIG.visuals;

// Normalized to reference height 800px = 1.0, origin (0,0) = top-left of reference canvas.
// Torso sleeves have been removed for clean sleeveless athletic armholes; base fills follow
// Nishikawa's skin/obsidian-navy/court palette so drawParts alone renders a clean silhouette.
export const PARTS: Part[] = [
  {
    name: 'head',
    fill: '#F6D9BE',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.3499, 0.2293],
      ['C', 0.3488, 0.244, 0.3468, 0.264, 0.3458, 0.281],
      ['C', 0.3455, 0.291, 0.355, 0.296, 0.367, 0.296],
      ['C', 0.379, 0.296, 0.3885, 0.291, 0.388, 0.28],
      ['C', 0.3875, 0.266, 0.3871, 0.2552, 0.3871, 0.2552],
      ['C', 0.3871, 0.2552, 0.362, 0.239, 0.362, 0.2398],
      ['C', 0.362, 0.2405, 0.3774, 0.2503, 0.3774, 0.2503],
      ['C', 0.3774, 0.2503, 0.3992, 0.2423, 0.3992, 0.2423],
      ['C', 0.3992, 0.2423, 0.4049, 0.2317, 0.4049, 0.2317],
      ['C', 0.4049, 0.2317, 0.4098, 0.2172, 0.4098, 0.2172],
      ['C', 0.4098, 0.2172, 0.4114, 0.2018, 0.4114, 0.2018],
      ['C', 0.4114, 0.2018, 0.4049, 0.1776, 0.4049, 0.1776],
      ['C', 0.4049, 0.1776, 0.3774, 0.1622, 0.3774, 0.1622],
      ['C', 0.3774, 0.1622, 0.3548, 0.1671, 0.3548, 0.1671],
      ['C', 0.3548, 0.1671, 0.337, 0.1954, 0.337, 0.1954],
      ['C', 0.337, 0.1954, 0.3499, 0.2285, 0.3499, 0.2293],
      ['Z'],
    ],
  },
  {
    name: 'body',
    fill: NV.jerseyBase,
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      // Sleeveless athletic tank + shorts bottom (no sleeve wings)
      ['M', 0.338, 0.277],
      ['C', 0.356, 0.275, 0.382, 0.276, 0.401, 0.279],
      ['C', 0.414, 0.281, 0.422, 0.289, 0.423, 0.302],
      // Smooth sculpted right sleeveless armhole
      ['C', 0.414, 0.322, 0.415, 0.348, 0.423, 0.369],
      // Tapered athletic waist -> hip -> shorts hem
      ['C', 0.422, 0.408, 0.417, 0.456, 0.422, 0.498],
      ['C', 0.427, 0.536, 0.439, 0.578, 0.44, 0.617],
      ['C', 0.44, 0.629, 0.418, 0.635, 0.386, 0.631],
      ['C', 0.375, 0.628, 0.369, 0.609, 0.365, 0.609],
      ['C', 0.361, 0.609, 0.352, 0.63, 0.318, 0.634],
      ['C', 0.298, 0.634, 0.289, 0.621, 0.294, 0.59],
      ['C', 0.3, 0.548, 0.312, 0.506, 0.314, 0.466],
      ['C', 0.316, 0.424, 0.312, 0.386, 0.309, 0.358],
      // Smooth sculpted left sleeveless armhole
      ['C', 0.316, 0.338, 0.317, 0.314, 0.309, 0.295],
      ['C', 0.311, 0.283, 0.322, 0.278, 0.338, 0.277],
      ['Z'],
    ],
  },
  {
    name: 'arm r1',
    fill: '#E8C3A4',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.312, 0.285],
      ['C', 0.324, 0.291, 0.324, 0.312, 0.314, 0.334],
      ['C', 0.3, 0.363, 0.277, 0.391, 0.258, 0.405],
      ['C', 0.246, 0.411, 0.234, 0.401, 0.236, 0.387],
      ['C', 0.244, 0.359, 0.27, 0.316, 0.291, 0.29],
      ['C', 0.299, 0.283, 0.306, 0.282, 0.312, 0.285],
      ['Z'],
    ],
  },
  {
    name: 'arm r2',
    fill: '#E8C3A4',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.248, 0.382],
      ['C', 0.256, 0.387, 0.254, 0.406, 0.243, 0.425],
      ['C', 0.223, 0.46, 0.194, 0.504, 0.174, 0.537],
      ['C', 0.165, 0.551, 0.151, 0.552, 0.149, 0.539],
      ['C', 0.15, 0.524, 0.169, 0.487, 0.193, 0.447],
      ['C', 0.214, 0.412, 0.234, 0.379, 0.248, 0.382],
      ['Z'],
    ],
  },
  {
    name: 'arm l1 ',
    fill: '#F6D9BE',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.416, 0.286],
      ['C', 0.431, 0.289, 0.449, 0.318, 0.464, 0.351],
      ['C', 0.475, 0.375, 0.48, 0.398, 0.472, 0.408],
      ['C', 0.461, 0.411, 0.445, 0.395, 0.432, 0.368],
      ['C', 0.418, 0.34, 0.406, 0.305, 0.408, 0.292],
      ['C', 0.41, 0.287, 0.413, 0.285, 0.416, 0.286],
      ['Z'],
    ],
  },
  {
    name: 'arm l2',
    fill: '#F6D9BE',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.467, 0.392],
      ['C', 0.479, 0.391, 0.501, 0.42, 0.524, 0.455],
      ['C', 0.55, 0.494, 0.574, 0.53, 0.572, 0.543],
      ['C', 0.568, 0.552, 0.551, 0.548, 0.535, 0.529],
      ['C', 0.507, 0.494, 0.477, 0.444, 0.461, 0.412],
      ['C', 0.458, 0.401, 0.46, 0.393, 0.467, 0.392],
      ['Z'],
    ],
  },
  {
    name: 'leg r1',
    fill: '#E8C3A4',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.313, 0.572],
      ['C', 0.336, 0.572, 0.361, 0.586, 0.358, 0.616],
      ['C', 0.353, 0.654, 0.335, 0.702, 0.318, 0.725],
      ['C', 0.307, 0.732, 0.292, 0.725, 0.292, 0.708],
      ['C', 0.292, 0.674, 0.299, 0.619, 0.305, 0.585],
      ['C', 0.307, 0.575, 0.309, 0.572, 0.313, 0.572],
      ['Z'],
    ],
  },
  {
    name: 'leg r2',
    fill: '#F6D9BE',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.389, 0.588],
      ['C', 0.416, 0.589, 0.436, 0.605, 0.438, 0.635],
      ['C', 0.438, 0.669, 0.429, 0.706, 0.417, 0.721],
      ['C', 0.403, 0.725, 0.384, 0.718, 0.378, 0.698],
      ['C', 0.373, 0.668, 0.375, 0.62, 0.379, 0.598],
      ['C', 0.381, 0.59, 0.384, 0.588, 0.389, 0.588],
      ['Z'],
    ],
  },
  {
    name: 'leg l1',
    fill: '#E8C3A4',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.296, 0.704],
      ['C', 0.313, 0.704, 0.326, 0.721, 0.323, 0.752],
      ['C', 0.319, 0.802, 0.308, 0.875, 0.304, 0.914],
      ['C', 0.307, 0.928, 0.3, 0.94, 0.275, 0.942],
      ['C', 0.258, 0.941, 0.26, 0.922, 0.268, 0.903],
      ['C', 0.273, 0.858, 0.279, 0.785, 0.284, 0.735],
      ['C', 0.286, 0.714, 0.29, 0.704, 0.296, 0.704],
      ['Z'],
    ],
  },
  {
    name: 'leg l2',
    fill: '#F6D9BE',
    stroke: '#2A2226',
    lw: 0.0036,
    d: [
      ['M', 0.399, 0.705],
      ['C', 0.418, 0.705, 0.431, 0.722, 0.435, 0.754],
      ['C', 0.44, 0.8, 0.449, 0.863, 0.459, 0.895],
      ['C', 0.476, 0.902, 0.486, 0.915, 0.485, 0.924],
      ['C', 0.479, 0.931, 0.434, 0.928, 0.418, 0.921],
      ['C', 0.411, 0.901, 0.4, 0.831, 0.391, 0.774],
      ['C', 0.384, 0.734, 0.386, 0.706, 0.399, 0.705],
      ['Z'],
    ],
  },
];

export function tracePartPath(
  ctx: CanvasRenderingContext2D,
  part: Part,
  ox: number,
  oy: number,
  s: number
): void {
  ctx.beginPath();
  for (const c of part.d) {
    if (c[0] === 'M') ctx.moveTo(ox + c[1] * s, oy + c[2] * s);
    else if (c[0] === 'L') ctx.lineTo(ox + c[1] * s, oy + c[2] * s);
    else if (c[0] === 'Q') {
      ctx.quadraticCurveTo(ox + c[1] * s, oy + c[2] * s, ox + c[3] * s, oy + c[4] * s);
    } else if (c[0] === 'C') {
      ctx.bezierCurveTo(
        ox + c[1] * s,
        oy + c[2] * s,
        ox + c[3] * s,
        oy + c[4] * s,
        ox + c[5] * s,
        oy + c[6] * s
      );
    } else if (c[0] === 'Z') ctx.closePath();
  }
}

export function drawParts(
  ctx: CanvasRenderingContext2D,
  parts: Part[],
  ox: number,
  oy: number,
  s: number,
  only?: string[]
): void {
  for (const p of parts) {
    if (only && !only.includes(p.name)) continue;
    tracePartPath(ctx, p, ox, oy, s);
    if (p.fill) {
      ctx.fillStyle = p.fill;
      ctx.fill();
    }
    if (p.stroke) {
      ctx.strokeStyle = p.stroke;
      ctx.lineWidth = Math.max(1, p.lw * s);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
  }
}

// ============================================================================
// Hierarchical Skeletal Pivots & Multi-Phase Procedural Animation Clips
// ============================================================================

export const VECTOR_REFERENCE_HEIGHT = 0.7808; // 0.9430 - 0.1622 in normalized [0..1] units
export const VECTOR_FLOOR_Y = 0.936;
export const VECTOR_CENTER_X = 0.366;

export const VECTOR_JOINTS = {
  pelvis: { x: 0.366, y: 0.598 },
  neck: { x: 0.367, y: 0.285 },
  shoulderR: { x: 0.311, y: 0.298 }, // Screen-left upper arm ('arm r1') seated in sleeveless armhole
  elbowR: { x: 0.244, y: 0.394 },
  shoulderL: { x: 0.415, y: 0.298 }, // Screen-right upper arm ('arm l1 ') seated in sleeveless armhole
  elbowL: { x: 0.47, y: 0.401 },
  hipR: { x: 0.326, y: 0.592 }, // Screen-left thigh ('leg r1')
  kneeR: { x: 0.303, y: 0.716 },
  hipL: { x: 0.402, y: 0.606 }, // Screen-right thigh ('leg r2')
  kneeL: { x: 0.408, y: 0.714 },
} as const;

export type VectorAnimId =
  | 'pose_idle'
  | 'clip_run'
  | 'clip_jump'
  | 'clip_spike'
  | 'clip_serve'
  | 'clip_block'
  | 'clip_receive'
  | 'clip_dive'
  | 'clip_win';

export interface VectorAnimDescriptor {
  id: VectorAnimId;
  label: string;
  poseFallback: PoseName;
  cycleSec: number;
  tag: string;
}

export const VECTOR_ANIMATIONS: ReadonlyArray<VectorAnimDescriptor> = [
  { id: 'pose_idle', label: 'Đứng thở (Idle)', poseFallback: 'idle', cycleSec: 2.0, tag: 'Loop' },
  { id: 'clip_run', label: 'Chạy bước (Run)', poseFallback: 'run', cycleSec: 0.56, tag: 'Loop' },
  { id: 'clip_jump', label: 'Nhảy bật (Jump)', poseFallback: 'jump', cycleSec: 1.05, tag: 'Chuỗi' },
  { id: 'clip_spike', label: 'Đà + Đập (Spike)', poseFallback: 'spike_swing', cycleSec: 1.45, tag: '4 pha' },
  { id: 'clip_serve', label: 'Tung + Phát (Serve)', poseFallback: 'serve_hit', cycleSec: 1.5, tag: '4 pha' },
  { id: 'clip_block', label: 'Chắn lưới (Block)', poseFallback: 'block', cycleSec: 1.15, tag: '3 pha' },
  { id: 'clip_receive', label: 'Đỡ bước 1 (Dig)', poseFallback: 'receive', cycleSec: 1.1, tag: '3 pha' },
  { id: 'clip_dive', label: 'Bay cứu bóng (Dive)', poseFallback: 'dive', cycleSec: 1.35, tag: '4 pha' },
  { id: 'clip_win', label: 'Ăn mừng (Victory)', poseFallback: 'win', cycleSec: 1.25, tag: 'Loop' },
];

export function mapPoseToVectorAnim(pose: PoseName): VectorAnimId {
  switch (pose) {
    case 'run':
      return 'clip_run';
    case 'jump':
      return 'clip_jump';
    case 'spike_windup':
    case 'spike_swing':
      return 'clip_spike';
    case 'serve_toss':
    case 'serve_hit':
      return 'clip_serve';
    case 'block':
      return 'clip_block';
    case 'receive':
    case 'set':
      return 'clip_receive';
    case 'dive':
      return 'clip_dive';
    case 'win':
      return 'clip_win';
    default:
      return 'pose_idle';
  }
}

export interface VectorKeyframe {
  torsoX: number; // Normalized offsets relative to reference height (1.0 = 800px scale)
  torsoY: number;
  torsoRot: number; // Radians, positive tilts forward (+X) around pelvis
  headRot: number; // Relative to torso
  shR: number; // Screen-left upper arm relative to torso
  elR: number; // Forearm relative to upper arm
  shL: number; // Screen-right upper arm relative to torso
  elL: number; // Forearm relative to upper arm
  hipR: number; // Screen-left thigh relative to pelvis
  kneeR: number; // Shin relative to thigh
  hipL: number; // Screen-right thigh relative to pelvis
  kneeL: number; // Shin relative to thigh
  squashX: number;
  squashY: number;
  liftNorm: number; // Airborne lift above floor in normalized units [0..~0.28]
}

export interface VectorResolvedFrame extends VectorKeyframe {
  phaseLabel: string;
  progress: number;
  hairSway: number; // Secondary spring inertia [-0.35..0.35] for spiky hair tips
}

const REST_FRAME: VectorKeyframe = {
  torsoX: 0,
  torsoY: 0,
  torsoRot: 0,
  headRot: 0,
  shR: 0,
  elR: 0,
  shL: 0,
  elL: 0,
  hipR: 0,
  kneeR: 0,
  hipL: 0,
  kneeL: 0,
  squashX: 1,
  squashY: 1,
  liftNorm: 0,
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

// Quintic smootherstep (zero 1st and 2nd derivatives at endpoints for fluid animation blends)
function smootherStep(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

function lerpFrame(a: VectorKeyframe, b: VectorKeyframe, t: number): VectorKeyframe {
  const k = smootherStep(t);
  return {
    torsoX: lerp(a.torsoX, b.torsoX, k),
    torsoY: lerp(a.torsoY, b.torsoY, k),
    torsoRot: lerp(a.torsoRot, b.torsoRot, k),
    headRot: lerp(a.headRot, b.headRot, k),
    shR: lerp(a.shR, b.shR, k),
    elR: lerp(a.elR, b.elR, k),
    shL: lerp(a.shL, b.shL, k),
    elL: lerp(a.elL, b.elL, k),
    hipR: lerp(a.hipR, b.hipR, k),
    kneeR: lerp(a.kneeR, b.kneeR, k),
    hipL: lerp(a.hipL, b.hipL, k),
    kneeL: lerp(a.kneeL, b.kneeL, k),
    squashX: lerp(a.squashX, b.squashX, k),
    squashY: lerp(a.squashY, b.squashY, k),
    liftNorm: lerp(a.liftNorm, b.liftNorm, k),
  };
}

interface TimelineStop {
  t: number; // 0..1
  label: string;
  pose: VectorKeyframe;
}

function sampleTimeline(
  stops: TimelineStop[],
  u: number
): VectorKeyframe & { phaseLabel: string; progress: number } {
  const wrapped = ((u % 1) + 1) % 1;
  for (let i = 0; i < stops.length - 1; i++) {
    const cur = stops[i];
    const nxt = stops[i + 1];
    if (wrapped >= cur.t && wrapped <= nxt.t) {
      const span = Math.max(0.0001, nxt.t - cur.t);
      const local = (wrapped - cur.t) / span;
      return {
        ...lerpFrame(cur.pose, nxt.pose, local),
        phaseLabel: cur.label,
        progress: wrapped,
      };
    }
  }
  const last = stops[stops.length - 1];
  return { ...last.pose, phaseLabel: last.label, progress: wrapped };
}

function evaluateCoreAnimation(
  animId: VectorAnimId,
  timeSec: number,
  poseOverride?: PoseName
): VectorKeyframe & { phaseLabel: string; progress: number } {
  if (poseOverride === 'spike_windup' && animId === 'clip_spike') {
    return {
      ...REST_FRAME,
      torsoRot: -0.24,
      headRot: 0.16,
      shR: 2.55,
      elR: -1.35,
      shL: -1.85,
      elL: -0.25,
      hipR: 0.35,
      kneeR: 0.78,
      hipL: -0.25,
      kneeL: 0.55,
      squashX: 0.95,
      squashY: 1.06,
      liftNorm: 0.18,
      phaseLabel: 'Lấy đà trên không',
      progress: 0.32,
    };
  }

  const desc = VECTOR_ANIMATIONS.find((a) => a.id === animId) ?? VECTOR_ANIMATIONS[0];
  const u = ((timeSec / desc.cycleSec) % 1 + 1) % 1;
  const s1 = Math.sin(u * Math.PI * 2);
  const c1 = Math.cos(u * Math.PI * 2);

  switch (animId) {
    case 'pose_idle': {
      const breathe = 0.5 - 0.5 * c1;
      return {
        ...REST_FRAME,
        torsoY: -0.006 * breathe,
        torsoRot: 0.04 + 0.025 * s1,
        headRot: -0.03 - 0.02 * s1,
        shR: -0.14 + 0.06 * s1,
        elR: -0.24 - 0.06 * breathe,
        shL: -0.08 - 0.06 * s1,
        elL: -0.2 - 0.05 * breathe,
        hipR: -0.04,
        kneeR: 0.06,
        hipL: 0.04,
        kneeL: 0.04,
        squashX: 1 + 0.015 * breathe,
        squashY: 1 - 0.015 * breathe,
        liftNorm: 0,
        phaseLabel: 'Thở nhịp sẵn sàng',
        progress: u,
      };
    }

    case 'clip_run': {
      const stride = s1;
      const bounce = Math.abs(c1);
      return {
        ...REST_FRAME,
        torsoX: 0.012,
        torsoY: 0.024 - 0.022 * bounce,
        torsoRot: 0.24 + 0.03 * Math.sin(u * Math.PI * 4),
        headRot: -0.18,
        shR: -0.25 + 0.85 * stride,
        elR: -0.82 - 0.22 * Math.max(0, -stride),
        shL: -0.12 - 0.82 * stride,
        elL: -0.82 - 0.22 * Math.max(0, stride),
        hipR: -0.62 * stride,
        kneeR: Math.max(0, stride) * 0.92 + 0.16,
        hipL: 0.62 * stride,
        kneeL: Math.max(0, -stride) * 0.92 + 0.16,
        squashX: 1.02 - 0.04 * bounce,
        squashY: 0.98 + 0.04 * bounce,
        liftNorm: bounce * 0.035,
        phaseLabel: stride >= 0 ? 'Bước chân trước' : 'Đạp chân sau',
        progress: u,
      };
    }

    case 'clip_jump':
      return sampleTimeline(
        [
          {
            t: 0,
            label: 'Chuẩn bị',
            pose: { ...REST_FRAME, torsoRot: 0.08, kneeR: 0.12, kneeL: 0.12 },
          },
          {
            t: 0.22,
            label: 'Nhún lấy đà',
            pose: {
              ...REST_FRAME,
              torsoY: 0.065,
              torsoRot: 0.3,
              headRot: -0.24,
              shR: 0.68,
              elR: -0.18,
              shL: 0.72,
              elL: -0.22,
              hipR: -0.45,
              kneeR: 0.85,
              hipL: -0.32,
              kneeL: 0.76,
              squashX: 1.1,
              squashY: 0.9,
              liftNorm: 0,
            },
          },
          {
            t: 0.5,
            label: 'Đỉnh không trung',
            pose: {
              ...REST_FRAME,
              torsoY: -0.012,
              torsoRot: -0.06,
              headRot: 0.06,
              shR: 2.55,
              elR: -0.22,
              shL: -2.45,
              elL: 0.22,
              hipR: -0.14,
              kneeR: 0.42,
              hipL: 0.18,
              kneeL: 0.34,
              squashX: 0.93,
              squashY: 1.08,
              liftNorm: 0.21,
            },
          },
          {
            t: 0.8,
            label: 'Tiếp đất nhún gối',
            pose: {
              ...REST_FRAME,
              torsoY: 0.055,
              torsoRot: 0.22,
              headRot: -0.16,
              shR: -0.45,
              elR: -0.35,
              shL: 0.35,
              elL: -0.35,
              hipR: -0.38,
              kneeR: 0.72,
              hipL: -0.24,
              kneeL: 0.64,
              squashX: 1.12,
              squashY: 0.89,
              liftNorm: 0,
            },
          },
          {
            t: 1,
            label: 'Chuẩn bị',
            pose: { ...REST_FRAME, torsoRot: 0.08, kneeR: 0.12, kneeL: 0.12 },
          },
        ],
        u
      );

    case 'clip_spike':
      return sampleTimeline(
        [
          {
            t: 0,
            label: 'Bước lấy đà',
            pose: {
              ...REST_FRAME,
              torsoY: 0.045,
              torsoRot: 0.28,
              headRot: -0.2,
              shR: 0.55,
              elR: -0.22,
              shL: 0.52,
              elL: -0.25,
              hipR: -0.32,
              kneeR: 0.72,
              hipL: 0.24,
              kneeL: 0.48,
              squashX: 1.08,
              squashY: 0.92,
              liftNorm: 0,
            },
          },
          {
            t: 0.3,
            label: 'Bật nhảy kéo cung',
            pose: {
              ...REST_FRAME,
              torsoRot: -0.26,
              headRot: 0.18,
              shR: 2.35,
              elR: -1.35,
              shL: -2.15,
              elL: -0.15,
              hipR: 0.36,
              kneeR: 0.88,
              hipL: -0.22,
              kneeL: 0.68,
              squashX: 0.92,
              squashY: 1.09,
              liftNorm: 0.22,
            },
          },
          {
            t: 0.54,
            label: 'Vung tay đập bóng!',
            pose: {
              ...REST_FRAME,
              torsoRot: 0.26,
              headRot: -0.1,
              shR: 3.35,
              elR: -0.05,
              shL: 0.12,
              elL: -1.35,
              hipR: -0.28,
              kneeR: 0.22,
              hipL: 0.26,
              kneeL: 0.46,
              squashX: 0.95,
              squashY: 1.06,
              liftNorm: 0.24,
            },
          },
          {
            t: 0.8,
            label: 'Tiếp đất hấp lực',
            pose: {
              ...REST_FRAME,
              torsoY: 0.055,
              torsoRot: 0.24,
              headRot: -0.18,
              shR: 4.85,
              elR: -0.32,
              shL: 0.22,
              elL: -0.55,
              hipR: -0.4,
              kneeR: 0.78,
              hipL: -0.22,
              kneeL: 0.65,
              squashX: 1.11,
              squashY: 0.9,
              liftNorm: 0,
            },
          },
          {
            t: 1,
            label: 'Bước lấy đà',
            pose: {
              ...REST_FRAME,
              torsoY: 0.045,
              torsoRot: 0.28,
              headRot: -0.2,
              shR: Math.PI * 2 + 0.55,
              elR: -0.22,
              shL: 0.52,
              elL: -0.25,
              hipR: -0.32,
              kneeR: 0.72,
              hipL: 0.24,
              kneeL: 0.48,
              squashX: 1.08,
              squashY: 0.92,
              liftNorm: 0,
            },
          },
        ],
        u
      );

    case 'clip_serve':
      return sampleTimeline(
        [
          {
            t: 0,
            label: 'Tung bóng cao',
            pose: {
              ...REST_FRAME,
              torsoRot: -0.08,
              headRot: -0.22,
              shR: 0.42,
              elR: -0.38,
              shL: -2.05,
              elL: -0.12,
              hipR: -0.12,
              kneeR: 0.18,
              hipL: 0.18,
              kneeL: 0.08,
              squashX: 1,
              squashY: 1,
              liftNorm: 0,
            },
          },
          {
            t: 0.35,
            label: 'Nhảy giương tay',
            pose: {
              ...REST_FRAME,
              torsoRot: -0.22,
              headRot: 0.12,
              shR: 2.38,
              elR: -1.25,
              shL: -1.65,
              elL: -0.22,
              hipR: 0.24,
              kneeR: 0.62,
              hipL: -0.22,
              kneeL: 0.5,
              squashX: 0.94,
              squashY: 1.07,
              liftNorm: 0.18,
            },
          },
          {
            t: 0.6,
            label: 'Phát bóng xuyên lưới',
            pose: {
              ...REST_FRAME,
              torsoRot: 0.24,
              headRot: -0.08,
              shR: 3.38,
              elR: -0.06,
              shL: 0.08,
              elL: -1.25,
              hipR: -0.22,
              kneeR: 0.18,
              hipL: 0.18,
              kneeL: 0.35,
              squashX: 0.96,
              squashY: 1.05,
              liftNorm: 0.21,
            },
          },
          {
            t: 0.85,
            label: 'Thu tay hạ cánh',
            pose: {
              ...REST_FRAME,
              torsoY: 0.035,
              torsoRot: 0.12,
              headRot: -0.08,
              shR: 4.95,
              elR: -0.32,
              shL: 0.2,
              elL: -0.42,
              hipR: -0.22,
              kneeR: 0.46,
              hipL: -0.12,
              kneeL: 0.38,
              squashX: 1.07,
              squashY: 0.93,
              liftNorm: 0,
            },
          },
          {
            t: 1,
            label: 'Tung bóng cao',
            pose: {
              ...REST_FRAME,
              torsoRot: -0.08,
              headRot: -0.22,
              shR: Math.PI * 2 + 0.42,
              elR: -0.38,
              shL: -2.05,
              elL: -0.12,
              hipR: -0.12,
              kneeR: 0.18,
              hipL: 0.18,
              kneeL: 0.08,
              squashX: 1,
              squashY: 1,
              liftNorm: 0,
            },
          },
        ],
        u
      );

    case 'clip_block':
      return sampleTimeline(
        [
          {
            t: 0,
            label: 'Thủ thế sát lưới',
            pose: {
              ...REST_FRAME,
              torsoY: 0.04,
              torsoRot: 0.12,
              shR: -1.15,
              elR: -1.25,
              shL: -0.75,
              elL: -1.25,
              hipR: -0.34,
              kneeR: 0.68,
              hipL: -0.26,
              kneeL: 0.6,
              squashX: 1.06,
              squashY: 0.94,
              liftNorm: 0,
            },
          },
          {
            t: 0.42,
            label: 'Bật tường chắn đôi',
            pose: {
              ...REST_FRAME,
              torsoRot: 0.12,
              headRot: -0.08,
              shR: -2.95,
              elR: -0.12,
              shL: -2.42,
              elL: 0.12,
              hipR: -0.08,
              kneeR: 0.16,
              hipL: 0.08,
              kneeL: 0.16,
              squashX: 0.93,
              squashY: 1.08,
              liftNorm: 0.21,
            },
          },
          {
            t: 0.78,
            label: 'Hạ xuống giữ thăng bằng',
            pose: {
              ...REST_FRAME,
              torsoY: 0.048,
              torsoRot: 0.14,
              shR: -1.22,
              elR: -1.05,
              shL: -0.82,
              elL: -1.05,
              hipR: -0.35,
              kneeR: 0.66,
              hipL: -0.24,
              kneeL: 0.58,
              squashX: 1.09,
              squashY: 0.91,
              liftNorm: 0,
            },
          },
          {
            t: 1,
            label: 'Thủ thế sát lưới',
            pose: {
              ...REST_FRAME,
              torsoY: 0.04,
              torsoRot: 0.12,
              shR: -1.15,
              elR: -1.25,
              shL: -0.75,
              elL: -1.25,
              hipR: -0.34,
              kneeR: 0.68,
              hipL: -0.26,
              kneeL: 0.6,
              squashX: 1.06,
              squashY: 0.94,
              liftNorm: 0,
            },
          },
        ],
        u
      );

    case 'clip_receive':
      return sampleTimeline(
        [
          {
            t: 0,
            label: 'Hạ trọng tâm',
            pose: {
              ...REST_FRAME,
              torsoY: 0.068,
              torsoRot: 0.34,
              headRot: -0.26,
              shR: -0.95,
              elR: -0.08,
              shL: -0.58,
              elL: -0.08,
              hipR: -0.52,
              kneeR: 0.94,
              hipL: -0.36,
              kneeL: 0.76,
              squashX: 1.08,
              squashY: 0.92,
              liftNorm: 0,
            },
          },
          {
            t: 0.45,
            label: 'Đẩy vai đỡ bước 1',
            pose: {
              ...REST_FRAME,
              torsoY: 0.032,
              torsoRot: 0.24,
              headRot: -0.18,
              shR: -1.35,
              elR: -0.05,
              shL: -0.95,
              elL: -0.05,
              hipR: -0.28,
              kneeR: 0.52,
              hipL: -0.16,
              kneeL: 0.38,
              squashX: 1.02,
              squashY: 0.98,
              liftNorm: 0,
            },
          },
          {
            t: 0.8,
            label: 'Thu thế phòng thủ',
            pose: {
              ...REST_FRAME,
              torsoY: 0.055,
              torsoRot: 0.28,
              headRot: -0.2,
              shR: -1.02,
              elR: -0.14,
              shL: -0.64,
              elL: -0.14,
              hipR: -0.42,
              kneeR: 0.78,
              hipL: -0.28,
              kneeL: 0.66,
              squashX: 1.05,
              squashY: 0.95,
              liftNorm: 0,
            },
          },
          {
            t: 1,
            label: 'Hạ trọng tâm',
            pose: {
              ...REST_FRAME,
              torsoY: 0.068,
              torsoRot: 0.34,
              headRot: -0.26,
              shR: -0.95,
              elR: -0.08,
              shL: -0.58,
              elL: -0.08,
              hipR: -0.52,
              kneeR: 0.94,
              hipL: -0.36,
              kneeL: 0.76,
              squashX: 1.08,
              squashY: 0.92,
              liftNorm: 0,
            },
          },
        ],
        u
      );

    case 'clip_dive':
      return sampleTimeline(
        [
          {
            t: 0,
            label: 'Đạp chân lao người',
            pose: {
              ...REST_FRAME,
              torsoY: 0.08,
              torsoRot: 0.52,
              headRot: -0.35,
              shR: -1.72,
              elR: -0.1,
              shL: -0.95,
              elL: -0.12,
              hipR: -0.52,
              kneeR: 0.84,
              hipL: 0.35,
              kneeL: 0.42,
              squashX: 1.04,
              squashY: 0.96,
              liftNorm: 0.01,
            },
          },
          {
            t: 0.38,
            label: 'Bay cứu bóng sát sàn',
            pose: {
              ...REST_FRAME,
              torsoX: 0.04,
              torsoY: 0.145,
              torsoRot: 1.02,
              headRot: -0.68,
              shR: -2.35,
              elR: -0.05,
              shL: -1.55,
              elL: -0.06,
              hipR: 0.25,
              kneeR: 0.24,
              hipL: 0.42,
              kneeL: 0.36,
              squashX: 1.09,
              squashY: 0.92,
              liftNorm: 0.04,
            },
          },
          {
            t: 0.72,
            label: 'Trượt sàn thu tay',
            pose: {
              ...REST_FRAME,
              torsoX: 0.02,
              torsoY: 0.16,
              torsoRot: 0.85,
              headRot: -0.55,
              shR: -1.85,
              elR: -0.32,
              shL: -1.05,
              elL: -0.4,
              hipR: -0.25,
              kneeR: 0.62,
              hipL: 0.12,
              kneeL: 0.52,
              squashX: 1.1,
              squashY: 0.9,
              liftNorm: 0,
            },
          },
          {
            t: 1,
            label: 'Đạp chân lao người',
            pose: {
              ...REST_FRAME,
              torsoY: 0.08,
              torsoRot: 0.52,
              headRot: -0.35,
              shR: -1.72,
              elR: -0.1,
              shL: -0.95,
              elL: -0.12,
              hipR: -0.52,
              kneeR: 0.84,
              hipL: 0.35,
              kneeL: 0.42,
              squashX: 1.04,
              squashY: 0.96,
              liftNorm: 0.01,
            },
          },
        ],
        u
      );

    case 'clip_win': {
      const hop = Math.max(0, Math.sin(u * Math.PI * 2));
      const pump = Math.sin(u * Math.PI * 4);
      return {
        ...REST_FRAME,
        torsoY: -0.01 * hop,
        torsoRot: -0.06 + 0.05 * pump,
        headRot: -0.05 + 0.06 * pump,
        shR: 2.58 + 0.24 * pump,
        elR: -0.32 - 0.15 * hop,
        shL: -2.42 - 0.24 * pump,
        elL: 0.32 + 0.15 * hop,
        hipR: -0.12 * hop,
        kneeR: 0.34 * hop,
        hipL: 0.12 * hop,
        kneeL: 0.28 * hop,
        squashX: 1 - 0.06 * hop,
        squashY: 1 + 0.06 * hop,
        liftNorm: 0.09 * hop,
        phaseLabel: hop > 0.35 ? 'Nhảy vung tay ăn mừng!' : 'Hô vang chiến thắng',
        progress: u,
      };
    }
  }
}

/**
 * Pure deterministic evaluator of the vector character's hierarchical bone angles AND
 * secondary spring-like hair momentum derived from vertical & angular velocity.
 */
export function evaluateVectorAnimation(
  animId: VectorAnimId,
  timeSec: number,
  poseOverride?: PoseName,
  simulateHairMotion: boolean = true
): VectorResolvedFrame {
  const cur = evaluateCoreAnimation(animId, timeSec, poseOverride);
  let hairSway = 0;
  if (simulateHairMotion) {
    const dtSample = 0.03;
    const prev = evaluateCoreAnimation(animId, Math.max(0, timeSec - dtSample), poseOverride);
    const vyNorm = (cur.liftNorm - prev.liftNorm) / dtSample; // + when rising, - when falling
    const vTorso = (cur.torsoRot - prev.torsoRot) / dtSample;
    const rawSway = -vyNorm * 0.14 - vTorso * 0.045 + Math.sin(timeSec * 3.8) * 0.04;
    hairSway = Math.max(-0.34, Math.min(0.34, rawSway));
  }
  return {
    ...cur,
    hairSway,
  };
}

// ============================================================================
// Nishikawa (#13) Apparel, Joint Caps, Spiky Golden Hair & Expression Layers
// ============================================================================

export interface VectorCharacterRenderOptions {
  x: number;
  y: number;
  facing: 1 | -1;
  heightScale?: number;
  lineless?: boolean;
  strokeWidthMult?: number;
  inkOverride?: string | null;
  mangaMode?: boolean;
  showJointGuides?: boolean;
  expression?: ExpressionName;
  isBlinking?: boolean;
}

function getPartByName(name: string): Part {
  const exact = PARTS.find((p) => p.name === name);
  if (exact) return exact;
  const trimmed = PARTS.find((p) => p.name.trim() === name.trim());
  if (!trimmed) {
    throw new Error(`Missing vector character part: ${name}`);
  }
  return trimmed;
}

function drawJointCap(
  ctx: CanvasRenderingContext2D,
  nx: number,
  ny: number,
  radiusNorm: number,
  fill: string,
  ox: number,
  oy: number,
  s: number
): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(ox + nx * s, oy + ny * s, radiusNorm * s, 0, Math.PI * 2);
  ctx.fill();
}

function drawNishikawaTorsoDetails(
  ctx: CanvasRenderingContext2D,
  bodyPart: Part,
  ox: number,
  oy: number,
  s: number,
  opts: VectorCharacterRenderOptions,
  inkColor: string
): void {
  const skinColor = opts.mangaMode ? '#F7F4EE' : '#F6D9BE';
  const skinShade = opts.mangaMode ? '#DDD7CD' : '#DCA982';
  const goldAccent = NV.jerseyAccent;
  const trimWhite = opts.mangaMode ? '#FFFFFF' : NV.shoeAccent;
  const jerseyShade = opts.mangaMode ? '#141418' : NV.jerseyShadow;

  ctx.save();
  tracePartPath(ctx, bodyPart, ox, oy, s);
  ctx.clip();

  // 1. Vertical athletic gold side stripes down tank sides
  ctx.fillStyle = goldAccent;
  ctx.fillRect(ox + 0.308 * s, oy + 0.275 * s, 0.015 * s, 0.23 * s);
  ctx.fillRect(ox + 0.41 * s, oy + 0.275 * s, 0.015 * s, 0.23 * s);

  // 2. Signature golden chest chevron across upper torso
  ctx.fillStyle = goldAccent;
  ctx.beginPath();
  ctx.moveTo(ox + 0.305 * s, oy + 0.338 * s);
  ctx.lineTo(ox + 0.366 * s, oy + 0.382 * s);
  ctx.lineTo(ox + 0.428 * s, oy + 0.338 * s);
  ctx.lineTo(ox + 0.428 * s, oy + 0.36 * s);
  ctx.lineTo(ox + 0.366 * s, oy + 0.404 * s);
  ctx.lineTo(ox + 0.305 * s, oy + 0.36 * s);
  ctx.closePath();
  ctx.fill();

  // 3. Trailing cel shadow band down left flank of jersey & shorts
  ctx.fillStyle = jerseyShade;
  ctx.globalAlpha = 0.56;
  ctx.beginPath();
  ctx.moveTo(ox + 0.29 * s, oy + 0.274 * s);
  ctx.lineTo(ox + 0.344 * s, oy + 0.274 * s);
  ctx.lineTo(ox + 0.336 * s, oy + 0.638 * s);
  ctx.lineTo(ox + 0.285 * s, oy + 0.638 * s);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // 4. Shorts waistband seam & vertical shorts gold pipings
  ctx.fillStyle = opts.mangaMode ? '#141418' : NV.shortsShadow;
  ctx.fillRect(ox + 0.29 * s, oy + 0.495 * s, 0.155 * s, 0.014 * s);
  ctx.fillStyle = goldAccent;
  ctx.fillRect(ox + 0.302 * s, oy + 0.506 * s, 0.011 * s, 0.13 * s);
  ctx.fillRect(ox + 0.42 * s, oy + 0.506 * s, 0.011 * s, 0.13 * s);

  // 5. Crisp #13 jersey numeral centered on chest (un-mirror horizontally when facing left)
  const numPx = Math.max(8, Math.round(0.088 * s));
  ctx.font = `900 ${numPx}px "Anton", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const numX = ox + 0.371 * s;
  const numY = oy + 0.435 * s;
  ctx.save();
  ctx.translate(numX, numY);
  if (opts.facing === -1) {
    ctx.scale(-1, 1);
  }
  if (!opts.lineless) {
    ctx.strokeStyle = jerseyShade;
    ctx.lineWidth = Math.max(1.6, 0.012 * s);
    ctx.strokeText('13', 0, 0);
  }
  ctx.fillStyle = trimWhite;
  ctx.fillText('13', 0, 0);
  ctx.restore();

  // 6. V-neck collar cutout revealing upper neck & clavicle skin
  ctx.beginPath();
  ctx.moveTo(ox + 0.337 * s, oy + 0.273 * s);
  ctx.lineTo(ox + 0.397 * s, oy + 0.273 * s);
  ctx.lineTo(ox + 0.367 * s, oy + 0.324 * s);
  ctx.closePath();
  ctx.fillStyle = skinColor;
  ctx.fill();

  // Subtle chin/collar shadow
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.moveTo(ox + 0.343 * s, oy + 0.275 * s);
  ctx.lineTo(ox + 0.376 * s, oy + 0.275 * s);
  ctx.lineTo(ox + 0.363 * s, oy + 0.306 * s);
  ctx.closePath();
  ctx.fill();

  // White/gold V-neck piping
  ctx.strokeStyle = opts.mangaMode ? '#141418' : NV.collarTrim;
  ctx.lineWidth = Math.max(1.1, 0.0065 * s);
  ctx.beginPath();
  ctx.moveTo(ox + 0.337 * s, oy + 0.275 * s);
  ctx.lineTo(ox + 0.367 * s, oy + 0.324 * s);
  ctx.lineTo(ox + 0.397 * s, oy + 0.275 * s);
  ctx.stroke();

  ctx.restore();

  // Re-stroke clean outer silhouette over clip details
  if (!opts.lineless) {
    tracePartPath(ctx, bodyPart, ox, oy, s);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = Math.max(1, bodyPart.lw * s);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function drawWristbandAndHand(
  ctx: CanvasRenderingContext2D,
  wristX: number,
  wristY: number,
  handX: number,
  handY: number,
  skinFill: string,
  inkColor: string,
  s: number,
  opts: VectorCharacterRenderOptions,
  drawBand: boolean
): void {
  const angle = Math.atan2(handY - wristY, handX - wristX);

  // Rounded athletic palm / hand tip first so wristband wraps cleanly over wrist seam
  ctx.save();
  ctx.translate(handX, handY);
  ctx.rotate(angle);
  ctx.fillStyle = skinFill;
  ctx.beginPath();
  ctx.ellipse(0.002 * s, 0, 0.0155 * s, 0.0135 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!opts.lineless) {
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = Math.max(0.9, 0.0028 * s);
    ctx.stroke();
  }
  ctx.restore();

  if (drawBand) {
    ctx.save();
    ctx.translate(wristX, wristY);
    ctx.rotate(angle);
    ctx.fillStyle = NV.wristbandColor;
    ctx.beginPath();
    ctx.roundRect(-0.008 * s, -0.0145 * s, 0.023 * s, 0.029 * s, 0.0045 * s);
    ctx.fill();
    if (!opts.lineless) {
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = Math.max(0.9, 0.0028 * s);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawThighShortsOverlay(
  ctx: CanvasRenderingContext2D,
  thighPart: Part,
  ox: number,
  oy: number,
  s: number,
  isBackLeg: boolean,
  opts: VectorCharacterRenderOptions,
  inkColor: string
): void {
  // Shorts cuff stays locked to the thigh bone (outside knee pivot)
  ctx.save();
  tracePartPath(ctx, thighPart, ox, oy, s);
  ctx.clip();
  ctx.fillStyle = opts.mangaMode
    ? '#16161A'
    : isBackLeg
      ? NV.shortsShadow
      : NV.shortsBase;
  ctx.fillRect(ox + 0.26 * s, oy + 0.56 * s, 0.2 * s, 0.072 * s);
  ctx.fillStyle = NV.jerseyAccent;
  ctx.fillRect(
    ox + (isBackLeg ? 0.296 : 0.422) * s,
    oy + 0.566 * s,
    0.01 * s,
    0.066 * s
  );
  ctx.restore();

  if (!opts.lineless) {
    tracePartPath(ctx, thighPart, ox, oy, s);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = Math.max(1, thighPart.lw * s);
    ctx.stroke();
  }
}

function drawShinSockAndShoeOverlay(
  ctx: CanvasRenderingContext2D,
  shinPart: Part,
  ox: number,
  oy: number,
  s: number,
  isBackLeg: boolean,
  opts: VectorCharacterRenderOptions,
  inkColor: string
): void {
  // White ankle sock + court sneaker inside shin clip (rotates with knee pivot)
  ctx.save();
  tracePartPath(ctx, shinPart, ox, oy, s);
  ctx.clip();

  // White athletic ankle sock
  ctx.fillStyle = opts.mangaMode ? '#FFFFFF' : NV.shoeAccent;
  ctx.fillRect(ox + 0.24 * s, oy + 0.858 * s, 0.28 * s, 0.052 * s);
  ctx.fillStyle = NV.jerseyAccent;
  ctx.fillRect(ox + 0.24 * s, oy + 0.863 * s, 0.28 * s, 0.008 * s);

  // Court sneaker upper + rubber gum sole
  ctx.fillStyle = opts.mangaMode ? '#18181D' : NV.shoeBase;
  ctx.fillRect(ox + 0.24 * s, oy + 0.896 * s, 0.28 * s, 0.056 * s);

  // Diagonal white sneaker accent wing
  ctx.fillStyle = opts.mangaMode ? '#FFFFFF' : NV.shoeAccent;
  ctx.beginPath();
  ctx.moveTo(ox + (isBackLeg ? 0.262 : 0.415) * s, oy + 0.922 * s);
  ctx.lineTo(ox + (isBackLeg ? 0.308 : 0.466) * s, oy + 0.902 * s);
  ctx.lineTo(ox + (isBackLeg ? 0.312 : 0.478) * s, oy + 0.916 * s);
  ctx.lineTo(ox + (isBackLeg ? 0.27 : 0.43) * s, oy + 0.928 * s);
  ctx.closePath();
  ctx.fill();

  // Court gum midsole strip
  ctx.fillStyle = opts.mangaMode ? '#141418' : '#D98E54';
  ctx.fillRect(ox + 0.24 * s, oy + (isBackLeg ? 0.929 : 0.918) * s, 0.28 * s, 0.018 * s);
  ctx.restore();

  if (!opts.lineless) {
    tracePartPath(ctx, shinPart, ox, oy, s);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = Math.max(1, shinPart.lw * s);
    ctx.stroke();
  }
}

function drawNishikawaHeadAndHair(
  ctx: CanvasRenderingContext2D,
  headPart: Part,
  ox: number,
  oy: number,
  s: number,
  hairSway: number,
  opts: VectorCharacterRenderOptions,
  inkColor: string
): void {
  const expr: ExpressionName = opts.expression ?? 'determined';
  const isBlinking = Boolean(opts.isBlinking);

  const skinFill = opts.mangaMode ? '#F7F4EE' : '#F6D9BE';
  const skinShade = opts.mangaMode ? '#DDD7CD' : '#DCA982';
  const hairBase = opts.mangaMode ? '#ECE6DA' : NV.hairBase;
  const hairShade = opts.mangaMode ? '#222226' : NV.hairShade;
  const hairLight = opts.mangaMode ? '#FFFFFF' : NV.hairLight;
  const eyeBase = opts.mangaMode ? '#D88D22' : '#D88D22';
  const eyeDark = '#6B3E07';
  const swayPx = hairSway * 0.032 * s;
  const lw = Math.max(1, headPart.lw * s);

  // 1. Back spiky nape tufts (behind head/neck)
  ctx.beginPath();
  ctx.moveTo(ox + 0.344 * s, oy + 0.194 * s);
  ctx.lineTo(ox + 0.314 * s + swayPx * 0.7, oy + 0.214 * s);
  ctx.lineTo(ox + 0.336 * s, oy + 0.223 * s);
  ctx.lineTo(ox + 0.32 * s + swayPx, oy + 0.242 * s);
  ctx.lineTo(ox + 0.348 * s, oy + 0.238 * s);
  ctx.closePath();
  ctx.fillStyle = hairShade;
  ctx.fill();
  if (!opts.lineless) {
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = lw * 0.9;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  // 2. Base head + cheek cel shadow + ear
  tracePartPath(ctx, headPart, ox, oy, s);
  ctx.fillStyle = skinFill;
  ctx.fill();

  ctx.save();
  tracePartPath(ctx, headPart, ox, oy, s);
  ctx.clip();
  // Cheek & jaw shadow on trailing left side
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.moveTo(ox + 0.33 * s, oy + 0.16 * s);
  ctx.lineTo(ox + 0.365 * s, oy + 0.16 * s);
  ctx.lineTo(ox + 0.358 * s, oy + 0.298 * s);
  ctx.lineTo(ox + 0.33 * s, oy + 0.298 * s);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  if (!opts.lineless) {
    // Clip head stroke above collar base (y <= 0.279) so neck blends seamlessly into V-neck skin
    ctx.save();
    ctx.beginPath();
    ctx.rect(ox + 0.28 * s, oy + 0.1 * s, 0.2 * s, 0.179 * s);
    ctx.clip();
    tracePartPath(ctx, headPart, ox, oy, s);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.restore();
  }

  // Trailing ear
  ctx.beginPath();
  ctx.ellipse(ox + 0.342 * s, oy + 0.214 * s, 0.0085 * s, 0.0125 * s, -0.15, 0, Math.PI * 2);
  ctx.fillStyle = skinFill;
  ctx.fill();
  if (!opts.lineless) {
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = Math.max(0.8, lw * 0.75);
    ctx.stroke();
  }

  // 3. Anime Eyes + 5 Expressions + Blink (clear separation below forehead bangs)
  const eyes: ReadonlyArray<{ ex: number; rx: number; ry: number }> = [
    { ex: ox + 0.376 * s, rx: 0.0112 * s, ry: 0.0102 * s },
    { ex: ox + 0.4 * s, rx: 0.0092 * s, ry: 0.0096 * s },
  ];
  const eyeY = oy + 0.213 * s;

  for (const eye of eyes) {
    if (isBlinking) {
      ctx.strokeStyle = opts.lineless ? hairShade : inkColor;
      ctx.lineWidth = Math.max(1.2, lw * 0.9);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(eye.ex - eye.rx, eyeY);
      ctx.quadraticCurveTo(eye.ex, eyeY + 0.005 * s, eye.ex + eye.rx, eyeY);
      ctx.stroke();
      continue;
    }

    // Sclera
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(eye.ex, eyeY, eye.rx, eye.ry, 0, 0, Math.PI * 2);
    ctx.fill();

    // Amber iris gradient
    const irisR = eye.rx * 0.76;
    const irisY = eyeY + 0.0008 * s;
    const g = ctx.createLinearGradient(eye.ex, irisY - eye.ry, eye.ex, irisY + eye.ry);
    g.addColorStop(0, eyeDark);
    g.addColorStop(0.55, eyeBase);
    g.addColorStop(1, '#FFE89A');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(eye.ex + 0.0012 * s, irisY, irisR, eye.ry * 0.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pupil core
    ctx.fillStyle = eyeDark;
    ctx.beginPath();
    ctx.ellipse(eye.ex + 0.0014 * s, irisY, irisR * 0.46, eye.ry * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Twin specular catchlights
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(eye.ex - 0.0012 * s, irisY - eye.ry * 0.34, Math.max(0.75, 0.0038 * s), 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(eye.ex + 0.0028 * s, irisY + eye.ry * 0.28, Math.max(0.45, 0.0022 * s), 0, Math.PI * 2);
    ctx.fill();

    // Bold upper lash line
    ctx.strokeStyle = opts.lineless ? hairShade : inkColor;
    ctx.lineWidth = Math.max(1.3, lw * 1.15);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(eye.ex - eye.rx * 1.15, eyeY - eye.ry * 0.32);
    ctx.quadraticCurveTo(eye.ex, eyeY - eye.ry * 1.18, eye.ex + eye.rx * 1.15, eyeY - eye.ry * 0.45);
    ctx.stroke();

    // Expressive eyebrow
    const browTilt =
      expr === 'determined' || expr === 'effort'
        ? 0.28
        : expr === 'shocked'
          ? -0.26
          : expr === 'happy'
            ? -0.08
            : 0.08;
    const browY = eyeY - eye.ry * 1.48 - (expr === 'shocked' ? 0.0035 * s : 0);
    ctx.strokeStyle = hairShade;
    ctx.lineWidth = Math.max(1.2, lw * 1.05);
    ctx.beginPath();
    ctx.moveTo(eye.ex - eye.rx * 1.05, browY - browTilt * 0.011 * s);
    ctx.lineTo(eye.ex + eye.rx * 1.05, browY + browTilt * 0.011 * s);
    ctx.stroke();
  }

  // Nose & expressive mouth
  ctx.fillStyle = skinShade;
  ctx.beginPath();
  ctx.arc(ox + 0.394 * s, oy + 0.226 * s, Math.max(0.7, 0.0028 * s), 0, Math.PI * 2);
  ctx.fill();

  const mouthX = ox + 0.388 * s;
  const mouthY = oy + 0.237 * s;
  ctx.strokeStyle = opts.lineless ? skinShade : inkColor;
  ctx.lineWidth = Math.max(1.0, lw * 0.85);
  ctx.beginPath();
  if (expr === 'effort' || expr === 'shocked') {
    ctx.fillStyle = opts.mangaMode ? '#18181D' : '#A64652';
    ctx.ellipse(mouthX, mouthY, 0.0085 * s, (expr === 'shocked' ? 0.0088 : 0.0055) * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (expr === 'happy') {
    ctx.moveTo(mouthX - 0.009 * s, mouthY - 0.002 * s);
    ctx.quadraticCurveTo(mouthX, mouthY + 0.008 * s, mouthX + 0.009 * s, mouthY - 0.003 * s);
    ctx.stroke();
  } else if (expr === 'determined') {
    ctx.moveTo(mouthX - 0.007 * s, mouthY);
    ctx.quadraticCurveTo(mouthX + 0.001 * s, mouthY + 0.0025 * s, mouthX + 0.009 * s, mouthY - 0.002 * s);
    ctx.stroke();
  } else {
    ctx.moveTo(mouthX - 0.007 * s, mouthY);
    ctx.quadraticCurveTo(mouthX, mouthY + 0.002 * s, mouthX + 0.007 * s, mouthY);
    ctx.stroke();
  }

  // 4. Front spiky golden crown & raised forehead bangs with spring sway
  const traceSpikyCrown = () => {
    ctx.beginPath();
    ctx.moveTo(ox + 0.335 * s, oy + 0.194 * s);
    ctx.lineTo(ox + 0.322 * s + swayPx * 0.5, oy + 0.162 * s);
    ctx.lineTo(ox + 0.344 * s + swayPx * 0.6, oy + 0.133 * s);
    ctx.lineTo(ox + 0.366 * s + swayPx * 0.4, oy + 0.146 * s);
    ctx.lineTo(ox + 0.388 * s + swayPx * 0.8, oy + 0.123 * s);
    ctx.lineTo(ox + 0.408 * s + swayPx * 0.5, oy + 0.147 * s);
    ctx.lineTo(ox + 0.432 * s + swayPx * 0.9, oy + 0.16 * s);
    ctx.lineTo(ox + 0.416 * s + swayPx * 0.4, oy + 0.181 * s);
    ctx.lineTo(ox + 0.427 * s + swayPx * 0.6, oy + 0.192 * s);
    // Forehead spiky bangs (trimmed above eyebrow line)
    ctx.lineTo(ox + 0.409 * s, oy + 0.183 * s);
    ctx.lineTo(ox + 0.399 * s, oy + 0.194 * s);
    ctx.lineTo(ox + 0.389 * s, oy + 0.175 * s);
    ctx.lineTo(ox + 0.376 * s, oy + 0.193 * s);
    ctx.lineTo(ox + 0.364 * s, oy + 0.174 * s);
    ctx.lineTo(ox + 0.352 * s, oy + 0.195 * s);
    ctx.lineTo(ox + 0.344 * s, oy + 0.182 * s);
    ctx.closePath();
  };

  traceSpikyCrown();
  ctx.fillStyle = hairBase;
  ctx.fill();

  // Cel shadow & golden specular highlight band inside hair clip
  ctx.save();
  traceSpikyCrown();
  ctx.clip();
  ctx.fillStyle = hairShade;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.moveTo(ox + 0.315 * s, oy + 0.14 * s);
  ctx.lineTo(ox + 0.365 * s, oy + 0.155 * s);
  ctx.lineTo(ox + 0.352 * s, oy + 0.215 * s);
  ctx.lineTo(ox + 0.315 * s, oy + 0.215 * s);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;

  // Dual zigzag specular highlight ribbon across crown
  ctx.strokeStyle = hairLight;
  ctx.lineWidth = Math.max(1.4, 0.0075 * s);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(ox + 0.352 * s, oy + 0.165 * s);
  ctx.quadraticCurveTo(ox + 0.384 * s, oy + 0.153 * s, ox + 0.412 * s, oy + 0.172 * s);
  ctx.stroke();
  ctx.restore();

  if (!opts.lineless) {
    traceSpikyCrown();
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

/**
 * Draws the normalized sleeveless Nishikawa (#13) vector character articulated around
 * anatomical joints, anchored at ground contact `(opts.x, opts.y)` at ~118px character height.
 */
export function drawVectorSampleCharacter(
  ctx: CanvasRenderingContext2D,
  frame: VectorResolvedFrame,
  opts: VectorCharacterRenderOptions
): void {
  const heightScale = opts.heightScale ?? 1.0;
  const s = (118 * heightScale) / VECTOR_REFERENCE_HEIGHT;
  const ox = -VECTOR_CENTER_X * s;
  const oy = -VECTOR_FLOOR_Y * s;

  const inkColor = opts.inkOverride ?? '#2A2226';
  const styledParts: Part[] = PARTS.map((part) => {
    let fill = part.fill;
    if (opts.mangaMode && fill) {
      const lower = fill.toLowerCase();
      if (lower === NV.jerseyBase.toLowerCase()) fill = '#1E1E24';
      else if (lower === '#e8c3a4') fill = '#E5DFD6';
      else fill = '#F7F4EE';
    }
    const stroke = opts.lineless ? null : inkColor;
    const lw = part.lw * (opts.strokeWidthMult ?? 1);
    return { ...part, fill, stroke, lw };
  });

  const getStyledPart = (name: string) =>
    styledParts.find((p) => p.name === name) ?? getPartByName(name);

  const drawSinglePart = (name: string) => {
    const part = getStyledPart(name);
    drawParts(ctx, [part], ox, oy, s, [part.name]);
  };

  const withPivot = (nx: number, ny: number, rot: number, fn: () => void) => {
    const px = ox + nx * s;
    const py = oy + ny * s;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(rot);
    ctx.translate(-px, -py);
    fn();
    ctx.restore();
  };

  const liftPx = frame.liftNorm * s;

  ctx.save();
  ctx.translate(opts.x, opts.y - liftPx);
  ctx.scale(opts.facing * frame.squashX, frame.squashY);
  ctx.translate(frame.torsoX * s, frame.torsoY * s);

  const backSkin = opts.mangaMode ? '#E5DFD6' : '#E8C3A4';
  const frontSkin = opts.mangaMode ? '#F7F4EE' : '#F6D9BE';
  const backShorts = opts.mangaMode ? '#16161A' : NV.shortsShadow;
  const frontShorts = opts.mangaMode ? '#1E1E24' : NV.shortsBase;

  // 1. Back / Screen-Left Arm Chain inside torso frame
  withPivot(VECTOR_JOINTS.pelvis.x, VECTOR_JOINTS.pelvis.y, frame.torsoRot, () => {
    withPivot(VECTOR_JOINTS.shoulderR.x, VECTOR_JOINTS.shoulderR.y, frame.shR, () => {
      drawSinglePart('arm r1');
      withPivot(VECTOR_JOINTS.elbowR.x, VECTOR_JOINTS.elbowR.y, frame.elR, () => {
        drawSinglePart('arm r2');
        drawJointCap(ctx, VECTOR_JOINTS.elbowR.x, VECTOR_JOINTS.elbowR.y, 0.0095, backSkin, ox, oy, s);
        drawWristbandAndHand(
          ctx,
          ox + 0.175 * s,
          oy + 0.511 * s,
          ox + 0.152 * s,
          oy + 0.543 * s,
          backSkin,
          inkColor,
          s,
          opts,
          true
        );
      });
    });
  });

  // 2. Back / Screen-Left Leg Chain (thigh 'leg r1' -> shin 'leg l1')
  withPivot(VECTOR_JOINTS.hipR.x, VECTOR_JOINTS.hipR.y, frame.hipR, () => {
    const thighR = getStyledPart('leg r1');
    const shinR = getStyledPart('leg l1');
    drawSinglePart('leg r1');
    drawThighShortsOverlay(ctx, thighR, ox, oy, s, true, opts, inkColor);
    withPivot(VECTOR_JOINTS.kneeR.x, VECTOR_JOINTS.kneeR.y, frame.kneeR, () => {
      drawSinglePart('leg l1');
      drawShinSockAndShoeOverlay(ctx, shinR, ox, oy, s, true, opts, inkColor);
    });
    drawJointCap(ctx, VECTOR_JOINTS.kneeR.x, VECTOR_JOINTS.kneeR.y, 0.012, backSkin, ox, oy, s);
    drawJointCap(ctx, VECTOR_JOINTS.hipR.x, VECTOR_JOINTS.hipR.y, 0.022, backShorts, ox, oy, s);
  });

  // 3. Front / Screen-Right Leg Chain (thigh 'leg r2' -> shin 'leg l2')
  withPivot(VECTOR_JOINTS.hipL.x, VECTOR_JOINTS.hipL.y, frame.hipL, () => {
    const thighL = getStyledPart('leg r2');
    const shinL = getStyledPart('leg l2');
    drawSinglePart('leg r2');
    drawThighShortsOverlay(ctx, thighL, ox, oy, s, false, opts, inkColor);
    withPivot(VECTOR_JOINTS.kneeL.x, VECTOR_JOINTS.kneeL.y, frame.kneeL, () => {
      drawSinglePart('leg l2');
      drawShinSockAndShoeOverlay(ctx, shinL, ox, oy, s, false, opts, inkColor);
    });
    drawJointCap(ctx, VECTOR_JOINTS.kneeL.x, VECTOR_JOINTS.kneeL.y, 0.012, frontSkin, ox, oy, s);
    drawJointCap(ctx, VECTOR_JOINTS.hipL.x, VECTOR_JOINTS.hipL.y, 0.023, frontShorts, ox, oy, s);
  });

  // 4. Sleeveless Nishikawa Torso + Head/Hair/Face + Front Arm Chain
  withPivot(VECTOR_JOINTS.pelvis.x, VECTOR_JOINTS.pelvis.y, frame.torsoRot, () => {
    const bodyPart = getStyledPart('body');
    drawSinglePart('body');
    drawNishikawaTorsoDetails(ctx, bodyPart, ox, oy, s, opts, inkColor);

    withPivot(VECTOR_JOINTS.neck.x, VECTOR_JOINTS.neck.y, frame.headRot, () => {
      const headPart = getStyledPart('head');
      drawNishikawaHeadAndHair(ctx, headPart, ox, oy, s, frame.hairSway, opts, inkColor);
    });

    withPivot(VECTOR_JOINTS.shoulderL.x, VECTOR_JOINTS.shoulderL.y, frame.shL, () => {
      drawSinglePart('arm l1 ');
      withPivot(VECTOR_JOINTS.elbowL.x, VECTOR_JOINTS.elbowL.y, frame.elL, () => {
        drawSinglePart('arm l2');
        drawJointCap(ctx, VECTOR_JOINTS.elbowL.x, VECTOR_JOINTS.elbowL.y, 0.009, frontSkin, ox, oy, s);
        drawWristbandAndHand(
          ctx,
          ox + 0.548 * s,
          oy + 0.514 * s,
          ox + 0.57 * s,
          oy + 0.543 * s,
          frontSkin,
          inkColor,
          s,
          opts,
          true
        );
      });
    });
  });

  // Optional debug joint visualization when Calibration overlay is enabled
  if (opts.showJointGuides) {
    const jointList = Object.values(VECTOR_JOINTS);
    ctx.fillStyle = '#FFE44D';
    ctx.strokeStyle = '#111111';
    ctx.lineWidth = 1.2;
    for (const j of jointList) {
      ctx.beginPath();
      ctx.arc(ox + j.x * s, oy + j.y * s, 2.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  ctx.restore();
}
