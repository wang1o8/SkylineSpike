import type { AnimationActionId, SampledKeyframePose } from './animationKeyframes';

// Six offsets per action in the existing time domain. Values are degrees,
// except lateral weight transfer (court pixels). Impact frames stay anchored.
type Keys = readonly [number, number, number, number, number, number];
type Motion = { lean: Keys; shoulder: Keys; shift: Keys; twist: Keys };
const swing: Motion = {
  lean: [-6, -4, 0, 8, 5, 0],
  shoulder: [-9, -5, 0, 10, 7, 0],
  shift: [-1, -0.4, 0, 1.6, 0.8, 0],
  twist: [-3, -1, 0, 3, 1, 0],
};
const set: Motion = {
  lean: [5, 2, 0, -4, -2, 0],
  shoulder: [6, -3, 0, -6, -2, 0],
  shift: [-1.1, -0.4, 0, 0.5, 0.25, 0],
  twist: [1, 0.4, 0, -1, -0.4, 0],
};
const block: Motion = {
  lean: [7, 2, -2, 0, 3, 6],
  shoulder: [10, -6, -2, 0, 4, 9],
  shift: [-1, -0.4, 0, 0, 0.25, -0.7],
  twist: [-1, 0, 0, 0, 0.4, 1],
};
const tracks: Record<AnimationActionId, Motion> = {
  idle: {
    lean: [2, 0, -2, 0, 3, 2],
    shoulder: [1, -3, -6, -3, 3, 1],
    shift: [-0.4, 0.1, 0.65, 0.2, -0.5, -0.4],
    twist: [0, 1, 2, 1, 0, 0],
  },
  run: {
    lean: [5, 2, 0, 5, 2, 0],
    shoulder: [-11, -5, 6, 11, 5, -6],
    shift: [0.5, 1, 0.2, -0.5, -1, -0.2],
    twist: [-3, -1, 2, 3, 1, -2],
  },
  jump: {
    lean: [7, 2, -3, -5, 2, 8],
    shoulder: [13, -7, -9, -4, 6, 11],
    shift: [-1.5, -0.5, 0, 0.8, 0.4, -1.5],
    twist: [1, -1, -2, -1, 0, 1],
  },
  receive: {
    lean: [4, 2, 0, -2, 1, 3],
    shoulder: [-5, -3, 0, 2, 4, 1],
    shift: [-0.7, -0.3, 0, 1, 0.3, 0],
    twist: [1, 0.5, 0, -0.7, -0.4, 0],
  },
  dive: {
    lean: [5, 4, 0, 3, 7, 2],
    shoulder: [-7, -4, 0, 6, 10, 2],
    shift: [1, 1.5, 0, 2, 1, 0],
    twist: [-2, -1, 0, 3, 2, 0],
  },
  set,
  skill_set: set,
  block,
  skill_block: block,
  windup: {
    lean: [5, 8, 1, -5, -9, -6],
    shoulder: [12, 9, -6, -10, -12, -9],
    shift: [-0.8, -1, 0, 0.5, -0.7, -1],
    twist: [0, 2, 0, -2, -4, -3],
  },
  swing,
  power: swing,
  serve_hit: swing,
  skill_spike: {
    lean: [6, -5, -8, 0, 9, 3],
    shoulder: [12, -10, -9, 0, 11, 6],
    shift: [-1, 0, -1, 0, 1, 0.5],
    twist: [1, -2, -3, 0, 3, 1],
  },
  tip: {
    lean: [-3, -2, 0, 3, 2, 0],
    shoulder: [-6, -2, 0, 5, 3, 0],
    shift: [-0.5, -0.2, 0, 0.5, 0.3, 0],
    twist: [-1, 0, 0, 1, 0.5, 0],
  },
  serve_toss: {
    lean: [3, 1, -3, -6, -8, -6],
    shoulder: [4, -4, -6, -8, -10, -9],
    shift: [-1, -0.6, 0, 0.3, 0.6, 0],
    twist: [1, 0, -1, -2, -2, -3],
  },
  win: {
    lean: [4, -4, -7, -3, -1, 0],
    shoulder: [8, -8, -12, -6, -3, 1],
    shift: [-0.5, 1, 1.3, 0.6, 0, 0],
    twist: [0, 2, 3, 1, 0, 0],
  },
  lose: {
    lean: [0, 3, 8, 10, 8, 6],
    shoulder: [0, 4, 7, 6, 3, 1],
    shift: [0, -0.5, -1, -1.2, -0.5, 0],
    twist: [0, -1, -2, -1, 0, 0],
  },
  approach_charge: {
    lean: [2, 4, 6, 7, 7, 6],
    shoulder: [4, 7, 10, 12, 12, 10],
    shift: [-0.4, -0.8, -1.0, -1.2, -1.2, -1.0],
    twist: [0, 0.5, 1, 1, 1, 0.5],
  },
  run_back_turn: {
    lean: [-4, -2, 0, -4, -2, 0],
    shoulder: [9, 4, -5, -9, -4, 5],
    shift: [-0.4, -0.8, -0.2, 0.4, 0.8, 0.2],
    twist: [-2, -1, -3, -2, -1, -3],
  },
  land_recover: {
    lean: [4, 7, 6, 3, 1, 0],
    shoulder: [6, 9, 7, 4, 1, 0],
    shift: [-0.5, -1.0, -0.8, -0.4, -0.1, 0],
    twist: [0.5, 1, 0.5, 0, 0, 0],
  },
  receive_knockback: {
    lean: [2, -4, -8, -5, -1, 0],
    shoulder: [-4, -8, -10, -6, -2, 0],
    shift: [-0.8, -1.8, -2.2, -1.4, -0.5, 0],
    twist: [0.5, 1.5, 2, 1, 0.3, 0],
  },
  jump_set: set,
  block_impact: block,
};

export function displayFrame(action: AnimationActionId, frame: SampledKeyframePose) {
  if (frame.isContactBeat) return frame;
  const track = tracks[action] ?? tracks.idle;
  // The sampler rounds frameIndex0 to the closest key; use the left key for interpolation.
  const i = frame.frameBlendT >= 0.5 ? (frame.frameIndex0 + 5) % 6 : frame.frameIndex0;
  const next = i === 5 ? (action === 'idle' || action === 'run' || action === 'run_back_turn' ? 0 : 5) : i + 1;
  const sample = (keys: Keys) => keys[i] + (keys[next] - keys[i]) * frame.frameBlendT;
  const lean = (sample(track.lean) * Math.PI) / 180;
  const shoulder = (sample(track.shoulder) * Math.PI) / 180;
  const paired =
    action === 'block' ||
    action === 'skill_block' ||
    action === 'set' ||
    action === 'skill_set' ||
    action === 'receive';
  return {
    ...frame,
    torsoRot: frame.torsoRot + lean,
    headRot: frame.headRot - lean * 0.72,
    torsoTwist: frame.torsoTwist + sample(track.twist),
    hipShiftX: frame.hipShiftX + sample(track.shift),
    leftShoulderRot: frame.leftShoulderRot + shoulder,
    rightShoulderRot: frame.rightShoulderRot + shoulder * (paired ? 1 : -0.8),
  };
}
