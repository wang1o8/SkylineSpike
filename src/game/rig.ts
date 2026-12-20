import {
  createSampledKeyframePose,
  projectSampledToBonePose,
  resolveActionIdForPose,
  sampleActionByFrameCursor,
  sampleActionByTimeSec,
  type AnimationActionId,
} from './animationKeyframes.ts';
import { getCharacterGameplayModifiers } from './characterSystem.ts';
import { resolveBaseCharacterId } from './cutoutUniforms.ts';
import { CONFIG } from './config.ts';
import type {
  ActionAnimPhase,
  BonePose,
  CharacterRig,
  ExpressionName,
  PlayerConditionKind,
  PlayerEntity,
  PoseName,
} from './types';

// Reusable Zero-GC buffer for sampling 6-keyframe skeletal poses
const RIG_KEYFRAME_BUF = createSampledKeyframePose();

// Global setting mirrored from GameEngine (default OFF = The Spike Full-Body Turn on Run & Slide)
let backTurnOnRetreatSetting = false;

export function setBackTurnOnRetreatOption(enabled: boolean): void {
  backTurnOnRetreatSetting = Boolean(enabled);
}

export function getBackTurnOnRetreatOption(): boolean {
  return backTurnOnRetreatSetting;
}

// Skeletal pose definitions, easing, blink/expression controller, and spring physics for hair/ribbons.
// Strictly visual: NEVER mutates ball or player physics positions.

export function getConditionBaselineExpression(kind?: PlayerConditionKind): ExpressionName {
  switch (kind) {
    case 'engaged':
      return 'determined';
    case 'worked_up':
      return 'effort';
    case 'discouraged':
      return 'shocked';
    case 'careless':
    case 'neutral':
    default:
      return 'normal';
  }
}

const BASE_POSE: BonePose = {
  torsoX: 0,
  torsoY: 0,
  torsoRot: 0.04,
  pelvisRot: 0.01,
  waistRot: 0.014,
  chestRot: 0.016,
  torsoYaw: 0,
  headRot: 0,
  leftShoulderRot: 0.35,
  leftElbowRot: -0.55,
  leftHandRot: 0,
  rightShoulderRot: -0.25,
  rightElbowRot: -0.45,
  rightHandRot: 0,
  leftHipRot: 0.14,
  leftKneeRot: -0.22,
  leftFootRot: 0,
  rightHipRot: -0.14,
  rightKneeRot: -0.18,
  rightFootRot: 0,
  scaleX: 1,
  scaleY: 1,
};

export function createInitialRig(seedOffset: number = 0): CharacterRig {
  const nodeCount = CONFIG.art.hairChainNodes;
  const hairChain = [];
  for (let i = 0; i < nodeCount; i++) {
    hairChain.push({ angle: 0, angularVelocity: 0 });
  }
  return {
    currentPose: 'idle',
    poseTime: seedOffset,
    blendPose: { ...BASE_POSE },
    hairSpring: { angle: 0, angularVelocity: 0 },
    hairChain,
    accessorySpring: { angle: 0, angularVelocity: 0 },
    blinkTimer: 1.5 + (seedOffset % 2.5),
    blinkDuration: CONFIG.art.blinkDuration,
    isBlinking: false,
    expression: 'normal',
    expressionTimer: 0,
    squashX: 1,
    squashY: 1,
    visualPushX: 0,
    hitFlashTimer: 0,
    skillAuraIntensity: 0,
    fatigueVisual: 0,
  };
}

export function triggerSquash(rig: CharacterRig, sx: number, sy: number): void {
  rig.squashX = sx;
  rig.squashY = sy;
}

export function setRigExpression(rig: CharacterRig, expression: ExpressionName, duration: number = 0.7): void {
  rig.expression = expression;
  rig.expressionTimer = duration;
}

/**
 * Computes target skeletal bone angles for a given pose name and animation phase.
 * Angles are in radians, authored in facing-right (+X) local space.
 */
export function computeTargetPose(pose: PoseName, t: number, walkCycle: number, vy: number): BonePose {
  const p: BonePose = { ...BASE_POSE };

  const actionId = resolveActionIdForPose(pose);
  if (actionId && pose !== 'spike_cross' && pose !== 'spike_line' && pose !== 'spike_quick' && pose !== 'spike_pipe' && pose !== 'spike_fast' && pose !== 'spike_roll' && pose !== 'serve_float' && pose !== 'serve_jump') {
    if (actionId === 'run' || actionId === 'run_back_turn') {
      const cursor = (((walkCycle / (Math.PI * 2)) % 1) + 1) % 1 * 6;
      sampleActionByFrameCursor(actionId, cursor, 'smooth', RIG_KEYFRAME_BUF);
      return projectSampledToBonePose(RIG_KEYFRAME_BUF, p);
    }
    if (actionId === 'jump') {
      const cursor = vy < -220 ? 2.1 : vy < 110 ? 3.0 : 4.2;
      sampleActionByFrameCursor('jump', cursor, 'smooth', RIG_KEYFRAME_BUF);
      return projectSampledToBonePose(RIG_KEYFRAME_BUF, p);
    }
    if (pose === 'spike_follow') {
      sampleActionByFrameCursor('swing', 3.4 + Math.min(1.6, t * 6), 'smooth_snap', RIG_KEYFRAME_BUF);
      return projectSampledToBonePose(RIG_KEYFRAME_BUF, p);
    }
    sampleActionByTimeSec(actionId, t, 'smooth_snap', RIG_KEYFRAME_BUF);
    return projectSampledToBonePose(RIG_KEYFRAME_BUF, p);
  }

  switch (pose) {
    case 'idle': {
      const breath = Math.sin(t * 3.1);
      const sway = Math.sin(t * 1.55);
      p.torsoY = 1.5 + breath * 2.2;
      p.torsoRot = 0.09 + breath * 0.025 + sway * 0.012;
      p.headRot = -0.04 - breath * 0.024 - sway * 0.014;
      p.leftShoulderRot = 0.56 + breath * 0.055;
      p.leftElbowRot = -1.12 - breath * 0.03;
      p.rightShoulderRot = -0.34 - breath * 0.05;
      p.rightElbowRot = -0.72 + breath * 0.025;
      p.leftHipRot = 0.2 + breath * 0.015;
      p.leftKneeRot = -0.3 - breath * 0.035;
      p.rightHipRot = -0.22 - breath * 0.012;
      p.rightKneeRot = -0.2 - breath * 0.025;
      break;
    }

    case 'run': {
      const stride = Math.sin(walkCycle);
      const lift = Math.abs(Math.cos(walkCycle));
      p.torsoY = -3.5 + lift * 4.5;
      p.torsoRot = 0.22;
      p.headRot = -0.12;
      p.leftHipRot = stride * 0.68;
      p.leftKneeRot = stride > 0 ? -0.32 : -0.82;
      p.rightHipRot = -stride * 0.68;
      p.rightKneeRot = stride < 0 ? -0.32 : -0.82;
      p.leftShoulderRot = -stride * 0.72 + 0.15;
      p.leftElbowRot = -1.05;
      p.rightShoulderRot = stride * 0.72 + 0.15;
      p.rightElbowRot = -1.05;
      break;
    }

    case 'jump': {
      const rising = vy < 0;
      p.torsoY = -4;
      p.torsoRot = rising ? -0.08 : 0.1;
      p.headRot = rising ? -0.14 : 0.05;
      p.leftShoulderRot = rising ? -2.25 : -1.55;
      p.leftElbowRot = -0.35;
      p.rightShoulderRot = rising ? -1.95 : -1.2;
      p.rightElbowRot = -0.4;
      p.leftHipRot = rising ? 0.35 : 0.45;
      p.leftKneeRot = rising ? -0.78 : -0.55;
      p.rightHipRot = rising ? -0.22 : 0.12;
      p.rightKneeRot = -0.92;
      break;
    }

    case 'receive': {
      // Low athletic forearm bump stance
      p.torsoY = 12;
      p.torsoX = 4;
      p.torsoRot = 0.44;
      p.headRot = -0.32;
      p.leftShoulderRot = -0.78;
      p.leftElbowRot = -0.08;
      p.rightShoulderRot = -0.72;
      p.rightElbowRot = -0.08;
      p.leftHipRot = 0.56;
      p.leftKneeRot = -0.92;
      p.rightHipRot = -0.34;
      p.rightKneeRot = -0.52;
      break;
    }

    case 'stagger': {
      // Violent backward Shield Break knockback stagger pose
      p.torsoY = 10;
      p.torsoX = -8;
      p.torsoRot = -0.46;
      p.headRot = 0.24;
      p.leftShoulderRot = -1.65;
      p.leftElbowRot = -0.42;
      p.rightShoulderRot = -1.25;
      p.rightElbowRot = -0.55;
      p.leftHipRot = 0.48;
      p.leftKneeRot = -0.74;
      p.rightHipRot = -0.38;
      p.rightKneeRot = -0.62;
      break;
    }

    case 'set': {
      // Overhead soft fingertips toss
      const lift = Math.min(1, t * 5);
      p.torsoY = 5 - lift * 9;
      p.torsoRot = -0.06;
      p.headRot = -0.22;
      p.leftShoulderRot = -2.55;
      p.leftElbowRot = -0.45 + lift * 0.25;
      p.rightShoulderRot = -2.42;
      p.rightElbowRot = -0.45 + lift * 0.25;
      p.leftHipRot = 0.25 - lift * 0.15;
      p.leftKneeRot = -0.42 + lift * 0.28;
      p.rightHipRot = -0.2;
      p.rightKneeRot = -0.28 + lift * 0.18;
      break;
    }

    case 'dive': {
      // Dramatic low pancake/sliding defensive rescue lunge
      p.torsoY = 24;
      p.torsoX = 14;
      p.torsoRot = 0.88;
      p.headRot = -0.42;
      p.leftShoulderRot = -1.18;
      p.leftElbowRot = -0.06;
      p.rightShoulderRot = -1.25;
      p.rightElbowRot = -0.08;
      p.leftHipRot = -0.82;
      p.leftKneeRot = -0.35;
      p.rightHipRot = -0.58;
      p.rightKneeRot = -0.62;
      break;
    }

    case 'spike_windup': {
      // Iconic arched anime bow draw back before smash (arm pulled back, body arched)
      p.torsoY = -6;
      p.torsoX = -3;
      p.torsoRot = -0.32;
      p.headRot = -0.1;
      p.leftShoulderRot = -1.72; // Guide arm pointing toward ball
      p.leftElbowRot = -0.22;
      p.rightShoulderRot = -2.96; // Striking arm cocked back high
      p.rightElbowRot = -1.32;
      p.leftHipRot = -0.32;
      p.leftKneeRot = -0.98;
      p.rightHipRot = -0.42;
      p.rightKneeRot = -1.14;
      break;
    }

    case 'spike_swing': {
      // Explosive overhead forward whip through contact
      p.torsoY = -6;
      p.torsoX = 5;
      p.torsoRot = 0.16;
      p.headRot = -0.08;
      p.leftShoulderRot = 0.55; // Guide arm pulled down for torque
      p.leftElbowRot = -0.85;
      p.rightShoulderRot = -2.42; // Striking arm extended high overhead at ball contact
      p.rightElbowRot = -0.06;
      p.leftHipRot = 0.42;
      p.leftKneeRot = -0.3;
      p.rightHipRot = 0.18;
      p.rightKneeRot = -0.45;
      break;
    }

    case 'spike_follow': {
      // Follow-through momentum across torso
      p.torsoY = 2;
      p.torsoRot = 0.36;
      p.headRot = -0.14;
      p.leftShoulderRot = 0.72;
      p.leftElbowRot = -0.6;
      p.rightShoulderRot = 0.52;
      p.rightElbowRot = -0.35;
      p.leftHipRot = 0.34;
      p.leftKneeRot = -0.42;
      p.rightHipRot = -0.18;
      p.rightKneeRot = -0.48;
      break;
    }

    case 'spike_power': {
      // W + J Power Down Spike: explosive steep downward full-body crunch & overhead smash
      p.torsoY = -6;
      p.torsoX = 8;
      p.torsoRot = 0.24;
      p.headRot = -0.04;
      p.leftShoulderRot = 0.88; // Guide arm whipped hard downward for maximum torque
      p.leftElbowRot = -1.05;
      p.rightShoulderRot = -2.26; // High overhead hammer smash through top of ball
      p.rightElbowRot = -0.04;
      p.leftHipRot = 0.58;
      p.leftKneeRot = -0.52;
      p.rightHipRot = 0.36;
      p.rightKneeRot = -0.78;
      break;
    }

    case 'spike_cross': {
      // A + J Cross Court Spike: diagonal torso twist & high sweeping cross-body arc
      p.torsoY = -5;
      p.torsoX = 4;
      p.torsoRot = 0.12;
      p.headRot = -0.14;
      p.leftShoulderRot = -0.35; // Counter-rotated guide shoulder for cross whip
      p.leftElbowRot = -0.92;
      p.rightShoulderRot = -2.40; // Sweeping high diagonal overhead topspin arc
      p.rightElbowRot = -0.16;
      p.leftHipRot = 0.32;
      p.leftKneeRot = -0.58;
      p.rightHipRot = -0.22;
      p.rightKneeRot = -0.68;
      break;
    }

    case 'spike_line': {
      // D + J Straight Line Spike: compact forward drive & high razor-straight snap
      p.torsoY = -4;
      p.torsoX = 10;
      p.torsoRot = 0.2;
      p.headRot = -0.12;
      p.leftShoulderRot = 0.45;
      p.leftElbowRot = -0.82;
      p.rightShoulderRot = -2.22; // Extended high-forward straight punch along line
      p.rightElbowRot = -0.04;
      p.leftHipRot = 0.24;
      p.leftKneeRot = -0.24;
      p.rightHipRot = -0.32;
      p.rightKneeRot = -0.42;
      break;
    }

    case 'spike_quick': {
      // Lightning-fast compact wrist snap high above net
      p.torsoY = -6;
      p.torsoX = 6;
      p.torsoRot = 0.14;
      p.headRot = -0.05;
      p.leftShoulderRot = 0.32;
      p.leftElbowRot = -0.78;
      p.rightShoulderRot = -2.35;
      p.rightElbowRot = -0.06;
      p.leftHipRot = 0.25;
      p.leftKneeRot = -0.42;
      p.rightHipRot = -0.1;
      p.rightKneeRot = -0.62;
      break;
    }

    case 'spike_pipe': {
      // Iconic flying back-row Pipe Attack high contact arch
      p.torsoY = -9;
      p.torsoX = 9;
      p.torsoRot = 0.26;
      p.headRot = -0.22;
      p.leftShoulderRot = 0.68;
      p.leftElbowRot = -0.75;
      p.rightShoulderRot = -2.22;
      p.rightElbowRot = -0.06;
      p.leftHipRot = -0.34;
      p.leftKneeRot = -0.72;
      p.rightHipRot = -0.52;
      p.rightKneeRot = -0.88;
      break;
    }

    case 'spike_fast': {
      // High-tempo whip drive overhead
      p.torsoY = -4;
      p.torsoX = 7;
      p.torsoRot = 0.2;
      p.headRot = -0.1;
      p.leftShoulderRot = 0.48;
      p.leftElbowRot = -0.9;
      p.rightShoulderRot = -2.28;
      p.rightElbowRot = -0.1;
      p.leftHipRot = 0.38;
      p.leftKneeRot = -0.36;
      p.rightHipRot = -0.15;
      p.rightKneeRot = -0.58;
      break;
    }

    case 'spike_tip': {
      // Delicate high outstretched fingertips feint over the block
      p.torsoY = -7;
      p.torsoRot = -0.06;
      p.headRot = -0.15;
      p.leftShoulderRot = -0.45;
      p.leftElbowRot = -0.65;
      p.rightShoulderRot = -2.65;
      p.rightElbowRot = -0.04;
      p.leftHipRot = 0.16;
      p.leftKneeRot = -0.32;
      p.rightHipRot = -0.12;
      p.rightKneeRot = -0.42;
      break;
    }

    case 'spike_roll': {
      // Upward-curving topspin wrist-roll arc
      p.torsoY = -4;
      p.torsoRot = -0.14;
      p.headRot = -0.18;
      p.leftShoulderRot = 0.25;
      p.leftElbowRot = -0.65;
      p.rightShoulderRot = -2.18;
      p.rightElbowRot = -0.32;
      p.leftHipRot = 0.22;
      p.leftKneeRot = -0.52;
      p.rightHipRot = -0.18;
      p.rightKneeRot = -0.66;
      break;
    }

    case 'block': {
      // High two-handed wall right above the net
      p.torsoY = -8;
      p.torsoRot = 0.04;
      p.headRot = -0.16;
      p.leftShoulderRot = -2.92;
      p.leftElbowRot = -0.06;
      p.rightShoulderRot = -2.82;
      p.rightElbowRot = -0.06;
      p.leftHipRot = 0.1;
      p.leftKneeRot = -0.18;
      p.rightHipRot = -0.08;
      p.rightKneeRot = -0.22;
      break;
    }

    case 'serve_toss': {
      p.torsoY = 2;
      p.torsoRot = -0.08;
      p.headRot = -0.26;
      p.leftShoulderRot = -2.05;
      p.leftElbowRot = -0.18;
      p.rightShoulderRot = 0.45;
      p.rightElbowRot = -0.65;
      p.leftHipRot = 0.24;
      p.leftKneeRot = -0.3;
      p.rightHipRot = -0.22;
      p.rightKneeRot = -0.2;
      break;
    }

    case 'serve_hit': {
      p.torsoY = -2;
      p.torsoX = 6;
      p.torsoRot = 0.2;
      p.headRot = -0.14;
      p.leftShoulderRot = 0.48;
      p.leftElbowRot = -0.7;
      p.rightShoulderRot = -2.18;
      p.rightElbowRot = -0.08;
      p.leftHipRot = 0.36;
      p.leftKneeRot = -0.32;
      p.rightHipRot = -0.3;
      p.rightKneeRot = -0.42;
      break;
    }

    case 'serve_float': {
      // Crisp flat-palm knuckleball punch with minimal follow-through
      p.torsoY = -1;
      p.torsoX = 4;
      p.torsoRot = 0.1;
      p.headRot = -0.16;
      p.leftShoulderRot = 0.28;
      p.leftElbowRot = -0.62;
      p.rightShoulderRot = -1.92;
      p.rightElbowRot = -0.05;
      p.leftHipRot = 0.32;
      p.leftKneeRot = -0.24;
      p.rightHipRot = -0.28;
      p.rightKneeRot = -0.26;
      break;
    }

    case 'serve_jump': {
      // Full airborne dynamic jump/power serve overhead strike reach
      p.torsoY = -8;
      p.torsoX = 6;
      p.torsoRot = 0.22;
      p.headRot = -0.14;
      p.leftShoulderRot = 0.58;
      p.leftElbowRot = -0.82;
      p.rightShoulderRot = -2.36;
      p.rightElbowRot = -0.06;
      p.leftHipRot = -0.24;
      p.leftKneeRot = -0.62;
      p.rightHipRot = -0.44;
      p.rightKneeRot = -0.84;
      break;
    }

    case 'win': {
      const hop = Math.abs(Math.sin(t * 6.5));
      const cheer = Math.sin(t * 10);
      p.torsoY = -hop * 12;
      p.torsoRot = -0.06 + cheer * 0.03;
      p.headRot = -0.12 - cheer * 0.04;
      p.leftShoulderRot = -2.75 + cheer * 0.16;
      p.leftElbowRot = -0.25 + hop * 0.08;
      p.rightShoulderRot = -2.55 - cheer * 0.16;
      p.rightElbowRot = -0.25 + hop * 0.08;
      p.leftHipRot = 0.22;
      p.leftKneeRot = -0.28 - hop * 0.35;
      p.rightHipRot = -0.22;
      p.rightKneeRot = -0.22 - hop * 0.35;
      break;
    }

    case 'lose': {
      const sigh = Math.sin(t * 2.2);
      p.torsoY = 10 + sigh * 1.8;
      p.torsoRot = 0.32 + sigh * 0.022;
      p.headRot = 0.28 + sigh * 0.025;
      p.leftShoulderRot = 0.65 + sigh * 0.03;
      p.leftElbowRot = -0.25;
      p.rightShoulderRot = 0.52 + sigh * 0.03;
      p.rightElbowRot = -0.25;
      p.leftHipRot = 0.36;
      p.leftKneeRot = -0.62 - sigh * 0.02;
      p.rightHipRot = -0.24;
      p.rightKneeRot = -0.48 - sigh * 0.02;
      break;
    }

    case 'skill_impact': {
      // Blazing signature smash pose (Crimson Impact / Scarlet Meteor)
      const pulse = Math.sin(t * 14) * 0.04;
      p.torsoY = -9;
      p.torsoX = 9;
      p.torsoRot = 0.38 + pulse;
      p.headRot = -0.14;
      p.leftShoulderRot = 0.76;
      p.leftElbowRot = -0.95;
      p.rightShoulderRot = -1.02 - pulse;
      p.rightElbowRot = -0.04;
      p.leftHipRot = 0.48;
      p.leftKneeRot = -0.28;
      p.rightHipRot = -0.32;
      p.rightKneeRot = -0.82;
      break;
    }

    case 'skill_tempo': {
      // Precision orchestrator fingertips boost pose (Blue Tempo / Frost Orchestrator)
      const floatWave = Math.sin(t * 8) * 2.4;
      p.torsoY = -7 + floatWave;
      p.torsoX = 2;
      p.torsoRot = -0.1;
      p.headRot = -0.24;
      p.leftShoulderRot = -2.68;
      p.leftElbowRot = -0.22;
      p.rightShoulderRot = -2.54;
      p.rightElbowRot = -0.22;
      p.leftHipRot = 0.2;
      p.leftKneeRot = -0.34;
      p.rightHipRot = -0.24;
      p.rightKneeRot = -0.48;
      break;
    }

    case 'skill_wall': {
      // Towering twin-arm fortress pose (Shadow Wall / Iron Aegis)
      p.torsoY = -13;
      p.torsoX = 2;
      p.torsoRot = 0.02;
      p.headRot = -0.18;
      p.leftShoulderRot = -3.02;
      p.leftElbowRot = -0.02;
      p.rightShoulderRot = -2.92;
      p.rightElbowRot = -0.02;
      p.leftHipRot = 0.06;
      p.leftKneeRot = -0.14;
      p.rightHipRot = -0.06;
      p.rightKneeRot = -0.16;
      break;
    }

    case 'reveal_cool': {
      // Confident athletic showcase pose for C/B/A card reveals (hand on hip + poised stance)
      const sway = Math.sin(t * 2.4) * 0.03;
      p.torsoY = Math.sin(t * 2.4) * 0.8;
      p.torsoX = 1;
      p.torsoRot = -0.06 + sway * 0.4;
      p.headRot = -0.05;
      p.leftShoulderRot = -0.34 + sway;
      p.leftElbowRot = -0.58;
      p.rightShoulderRot = 0.44;
      p.rightElbowRot = -1.18;
      p.leftHipRot = 0.16;
      p.leftKneeRot = -0.12;
      p.rightHipRot = -0.18;
      p.rightKneeRot = -0.1;
      break;
    }
  }

  return p;
}

function lerp(a: number, b: number, k: number): number {
  return a + (b - a) * k;
}

/**
 * Modulates a target skeletal pose by explicit anticipation -> execution -> recovery phases.
 * Ensures crisp readability without mutating any gameplay physics state.
 */
function applyActionPhaseModifier(
  pose: BonePose,
  phase: ActionAnimPhase,
  isSkill: boolean
): void {
  if (phase === 'anticipation') {
    const k = isSkill ? 1.35 : 1.0;
    pose.torsoY += 2.6 * k;
    pose.torsoRot -= 0.14 * k;
    pose.rightShoulderRot -= 0.22 * k;
    pose.rightElbowRot -= 0.18 * k;
    pose.leftKneeRot -= 0.12 * k;
  } else if (phase === 'execution') {
    const k = isSkill ? 1.4 : 1.0;
    pose.torsoX += 2.2 * k;
    pose.torsoRot += 0.09 * k;
    pose.rightElbowRot = Math.min(-0.02, pose.rightElbowRot + 0.08 * k);
  } else if (phase === 'recovery') {
    // Relax slightly back toward athletic ready stance
    pose.torsoRot = lerp(pose.torsoRot, BASE_POSE.torsoRot, 0.28);
    pose.leftShoulderRot = lerp(pose.leftShoulderRot, BASE_POSE.leftShoulderRot, 0.22);
    pose.rightShoulderRot = lerp(pose.rightShoulderRot, BASE_POSE.rightShoulderRot, 0.22);
  }
}

/**
 * Updates skeletal pose blending, hair/ribbon spring physics, squash-and-stretch recovery,
 * skill aura/fatigue visual channels, eyelid blinking, and facial expression timers.
 */
export function updatePlayerRig(player: PlayerEntity, dt: number): void {
  const rig = player.rig;
  const mods = getCharacterGameplayModifiers(player);
  const animDt = dt * mods.animSpeedMult;
  if (rig.strikeTarget) {
    rig.strikeTarget.remaining -= dt;
    if (rig.strikeTarget.remaining <= 0 || player.spikeWindowPhase !== 'follow_through')
      rig.strikeTarget = undefined;
  }

  // Determine desired pose from entity state, skill state & active attack style
  let targetPose: PoseName = 'idle';
  const skillActive = player.skillActiveTimer > 0.02;

  const swPhase = player.spikeWindowPhase ?? 'none';
  if (swPhase !== 'none' || player.spikePhase !== 'none') {
    const isWindup =
      swPhase === 'windup' ||
      swPhase === 'contact_prep' ||
      (swPhase === 'none' && player.spikePhase === 'windup');
    const isSwing =
      swPhase === 'contact_window' ||
      (swPhase === 'none' && player.spikePhase === 'swing');
    const variant = player.spikeVariant ?? null;

    if (variant === 'tip_drop' || player.activeAttackType === 'tip') {
      // S + J Tip / Drop Shot NEVER reuses the heavy spike windup or violent follow-through!
      targetPose = 'spike_tip';
    } else if (isWindup) {
      targetPose = variant ? CONFIG.spikeVariants[variant].windupPose : 'spike_windup';
    } else if (isSwing) {
      if (skillActive && player.data.skill.trigger === 'spike') {
        targetPose = 'skill_impact';
      } else if (variant) {
        targetPose = CONFIG.spikeVariants[variant].pose;
      } else {
        switch (player.activeAttackType ?? player.spikeDesiredAttackType) {
          case 'quick':
            targetPose = 'spike_quick';
            break;
          case 'pipe':
            targetPose = 'spike_pipe';
            break;
          case 'fast':
            targetPose = 'spike_fast';
            break;
          case 'tip':
            targetPose = 'spike_tip';
            break;
          case 'roll':
            targetPose = 'spike_roll';
            break;
          default:
            targetPose = 'spike_swing';
            break;
        }
      }
    } else {
      targetPose =
        variant === 'power_down'
          ? 'spike_power'
          : rig.currentPose === 'skill_impact'
            ? 'skill_impact'
            : 'spike_follow';
    }
  } else if ((rig.blockImpactTimer ?? 0) > 0) {
    targetPose = 'block_impact';
  } else if ((rig.knockbackAnimTimer ?? 0) > 0) {
    targetPose = 'receive_knockback';
  } else if ((player.staggerTimer ?? 0) > 0) {
    targetPose = 'stagger';
  } else if (player.lockedPose && player.animLockTimer > 0) {
    targetPose = !player.grounded && player.lockedPose === 'set' ? 'jump_set' : player.lockedPose;
  } else if (!player.grounded) {
    targetPose = 'jump';
  } else if (player.jumpChargeActive) {
    targetPose = 'approach_charge';
  } else if ((rig.landRecoverTimer ?? 0) > 0 || (player.approachStage === 'LANDING_RECOVERY' && (player.landingRecoveryTimer ?? 0) > 0.04)) {
    targetPose = 'land_recover';
  } else if (Math.abs(player.vx) > 28) {
    targetPose =
      backTurnOnRetreatSetting && player.vx * player.facing < -130
        ? 'run_back_turn'
        : 'run';
  }

  // Tick event-driven skeletal animation timers cleanly
  if ((rig.blockImpactTimer ?? 0) > 0) {
    rig.blockImpactTimer = Math.max(0, (rig.blockImpactTimer ?? 0) - dt);
  }
  if ((rig.knockbackAnimTimer ?? 0) > 0) {
    rig.knockbackAnimTimer = Math.max(0, (rig.knockbackAnimTimer ?? 0) - dt);
  }
  if ((rig.landRecoverTimer ?? 0) > 0) {
    rig.landRecoverTimer = Math.max(0, (rig.landRecoverTimer ?? 0) - dt);
  }

  // Live 3v3 matches NEVER apply preview-only elevation or frame-scrubbing overrides
  rig.animActionId = null;
  rig.animFrameCursor = null;
  rig.animUsePreviewLift = false;
  rig.animPreviewLiftPx = 0;

  if (rig.currentPose !== targetPose) {
    rig.currentPose = targetPose;
    rig.poseTime = 0;
  } else {
    rig.poseTime += animDt;
  }

  const desired = computeTargetPose(targetPose, rig.poseTime, player.walkCycle, player.vy);
  const stage = player.approachStage ?? 'IDLE';
  const momentum = Math.max(0, Math.min(1, player.approachMomentum ?? 0));

  // Nishikawa signature confident angled-shoulder stance & approach crouch bias
  if (resolveBaseCharacterId(player.data.id) === 'nishikawa' && player.grounded) {
    if (player.charState?.charging) {
      const g = Math.max(0, Math.min(1, player.charState.gauge ?? 0));
      desired.torsoY += 4 + g * 3.5;
      desired.torsoRot += 0.14 + g * 0.08;
      desired.leftShoulderRot = 0.55 + g * 0.25;
      desired.rightShoulderRot = 0.65 + g * 0.28;
    } else if (targetPose === 'idle') {
      desired.torsoRot -= 0.055;
      desired.headRot += 0.045;
      desired.leftShoulderRot = 0.24;
      desired.leftElbowRot = -0.26;
      desired.rightShoulderRot = -0.14;
      desired.rightElbowRot = -0.34;
      desired.leftHipRot += 0.08;
      desired.rightHipRot -= 0.08;
    }
  }

  // Reflect speed/jump stats and 8-stage Spike Approach cleanly in rig silhouette
  if (targetPose === 'run') {
    const maxRunSpeed = CONFIG.physics.playerBaseSpeed * mods.speedMult;
    const speedIntensity = Math.min(1.25, Math.abs(player.vx) / Math.max(120, maxRunSpeed));
    desired.torsoRot *= 0.72 + speedIntensity * 0.34;
    if (stage === 'APPROACH_RUN' && momentum > 0.1) {
      desired.torsoRot += 0.08 * momentum;
      desired.torsoY += 1.4 * momentum;
      desired.leftShoulderRot -= 0.14 * momentum;
      desired.rightShoulderRot -= 0.12 * momentum;
    }
  } else if (targetPose === 'jump') {
    const jumpFactor = Math.max(0.85, Math.min(1.2, mods.jumpMult));
    desired.torsoY -= (jumpFactor - 1) * 14;
    if (stage === 'JUMP_ASCEND') {
      desired.torsoY -= 4;
      desired.torsoRot -= 0.05;
      desired.leftShoulderRot -= 0.18;
      desired.rightShoulderRot -= 0.18;
    } else if (stage === 'HANG_APEX') {
      // Mid-air anime bow-hang readiness before whipping into SPIKE_SWING
      desired.torsoY -= 6;
      desired.torsoRot = lerp(desired.torsoRot, -0.14, 0.7);
      desired.headRot = -0.18;
      desired.leftShoulderRot = -1.96;
      desired.leftElbowRot = -0.28;
      desired.rightShoulderRot = -2.46;
      desired.rightElbowRot = -0.78;
      desired.leftHipRot = 0.24;
      desired.leftKneeRot = -0.68;
      desired.rightHipRot = -0.26;
      desired.rightKneeRot = -0.84;
    } else if (stage === 'DESCENT') {
      desired.torsoRot += 0.06;
      desired.leftShoulderRot = lerp(desired.leftShoulderRot, -1.08, 0.45);
      desired.rightShoulderRot = lerp(desired.rightShoulderRot, -0.88, 0.45);
      desired.leftKneeRot = -0.38;
      desired.rightKneeRot = -0.46;
    }
  }

  // PLANT_STEP pre-jump crouch & backward arm draw
  if (
    stage === 'PLANT_STEP' &&
    player.grounded &&
    (targetPose === 'idle' || targetPose === 'run')
  ) {
    desired.torsoY += 7.5;
    desired.torsoRot += 0.14;
    desired.headRot = -0.16;
    desired.leftHipRot += 0.34;
    desired.leftKneeRot = -0.62;
    desired.rightHipRot -= 0.06;
    desired.rightKneeRot = -0.56;
    desired.leftShoulderRot = 0.72;
    desired.leftElbowRot = -0.35;
    desired.rightShoulderRot = 0.82;
    desired.rightElbowRot = -0.35;
  }

  // Apply explicit anticipation / execution / recovery modulation
  if (player.actionAnimPhase !== 'none') {
    applyActionPhaseModifier(desired, player.actionAnimPhase, skillActive || targetPose.startsWith('skill_'));
  }

  // Landing knee absorption: combines LANDING_RECOVERY timer & touchdown squash on ground
  const landingTimerComp =
    stage === 'LANDING_RECOVERY' && (player.landingRecoveryTimer ?? 0) > 0
      ? Math.min(1, (player.landingRecoveryTimer ?? 0) / CONFIG.jump.landingRecoveryHighImpactSec)
      : 0;
  const squashComp =
    player.grounded && rig.squashX > 1.04 ? Math.max(0, Math.min(1, (rig.squashX - 1.04) * 5.2)) : 0;
  const landComp = Math.max(landingTimerComp, squashComp);
  if (player.grounded && landComp > 0.02 && targetPose !== 'dive' && targetPose !== 'receive') {
    desired.torsoY += landComp * 5.8;
    desired.torsoRot += landComp * 0.09;
    desired.leftHipRot += landComp * 0.22;
    desired.leftKneeRot -= landComp * 0.44;
    desired.rightHipRot += landComp * 0.16;
    desired.rightKneeRot -= landComp * 0.38;
    desired.leftShoulderRot += landComp * 0.12;
    desired.rightShoulderRot -= landComp * 0.1;
  }

  // Overlapping secondary follow-through on head & subtle startled recoil when shocked
  const torsoDelta = desired.torsoRot - rig.blendPose.torsoRot;
  desired.headRot -= Math.max(-0.14, Math.min(0.14, torsoDelta * 0.2));
  if (rig.expression === 'shocked') {
    desired.headRot -= 0.06;
    desired.torsoY += 1.0;
  }

  // Smooth phase-aware blend rate between run, jump, actions, and recovery
  let blendSpeed = 14;
  if (targetPose.startsWith('skill_') || player.actionAnimPhase === 'execution') {
    blendSpeed = 30;
  } else if (stage === 'PLANT_STEP') {
    blendSpeed = 28;
  } else if (
    targetPose.startsWith('spike_') ||
    targetPose === 'block' ||
    targetPose === 'receive' ||
    targetPose.startsWith('serve_')
  ) {
    blendSpeed = 24;
  } else if (stage === 'HANG_APEX') {
    blendSpeed = 22;
  } else if (player.actionAnimPhase === 'recovery') {
    blendSpeed = 12;
  } else if (targetPose === 'jump' || targetPose === 'run') {
    blendSpeed = 17;
  }
  const blendRate = 1 - Math.exp(-blendSpeed * mods.animSpeedMult * dt);

  const b = rig.blendPose;
  b.torsoX = lerp(b.torsoX, desired.torsoX, blendRate);
  b.torsoY = lerp(b.torsoY, desired.torsoY, blendRate);
  b.torsoRot = lerp(b.torsoRot, desired.torsoRot, blendRate);
  b.pelvisRot = lerp(b.pelvisRot ?? b.torsoRot * 0.25, desired.pelvisRot ?? desired.torsoRot * 0.25, blendRate);
  b.waistRot = lerp(b.waistRot ?? b.torsoRot * 0.35, desired.waistRot ?? desired.torsoRot * 0.35, blendRate);
  b.chestRot = lerp(b.chestRot ?? b.torsoRot * 0.4, desired.chestRot ?? desired.torsoRot * 0.4, blendRate);
  b.torsoYaw = lerp(b.torsoYaw ?? 0, desired.torsoYaw ?? 0, blendRate);
  b.headRot = lerp(b.headRot, desired.headRot, blendRate);
  b.leftShoulderRot = lerp(b.leftShoulderRot, desired.leftShoulderRot, blendRate);
  b.leftElbowRot = lerp(b.leftElbowRot, desired.leftElbowRot, blendRate);
  b.leftHandRot = lerp(b.leftHandRot ?? 0, desired.leftHandRot ?? 0, blendRate);
  b.rightShoulderRot = lerp(b.rightShoulderRot, desired.rightShoulderRot, blendRate);
  b.rightElbowRot = lerp(b.rightElbowRot, desired.rightElbowRot, blendRate);
  b.rightHandRot = lerp(b.rightHandRot ?? 0, desired.rightHandRot ?? 0, blendRate);
  b.leftHipRot = lerp(b.leftHipRot, desired.leftHipRot, blendRate);
  b.leftKneeRot = lerp(b.leftKneeRot, desired.leftKneeRot, blendRate);
  b.leftFootRot = lerp(b.leftFootRot ?? 0, desired.leftFootRot ?? 0, blendRate);
  b.rightHipRot = lerp(b.rightHipRot, desired.rightHipRot, blendRate);
  b.rightKneeRot = lerp(b.rightKneeRot, desired.rightKneeRot, blendRate);
  b.rightFootRot = lerp(b.rightFootRot ?? 0, desired.rightFootRot ?? 0, blendRate);

  // Squash & stretch + visual pushback exponential settle back to rest
  const sqRate = 1 - Math.exp(-14 * dt);
  rig.squashX = lerp(rig.squashX, 1, sqRate);
  rig.squashY = lerp(rig.squashY, 1, sqRate);
  rig.visualPushX = lerp(rig.visualPushX, 0, 1 - Math.exp(-16 * dt));
  b.scaleX = rig.squashX;
  b.scaleY = rig.squashY;

  // Skill aura & low-stamina visual feedback channels
  const targetAura =
    player.skillActiveTimer > 0
      ? 1.0
      : player.skillArmed
      ? 0.78
      : player.teamTempoBuffTimer > 0
      ? 0.42
      : 0;
  rig.skillAuraIntensity = lerp(rig.skillAuraIntensity, targetAura, 1 - Math.exp(-10 * dt));

  const staminaRatio = player.maxStamina > 0 ? player.stamina / player.maxStamina : 1;
  const targetFatigue = staminaRatio < 0.35 ? (0.35 - staminaRatio) / 0.35 : 0;
  rig.fatigueVisual = lerp(rig.fatigueVisual, targetFatigue, 1 - Math.exp(-6 * dt));

  // Multi-node hair spring chain & ribbon spring physics driven by local horizontal/vertical velocity
  const localVx = player.vx * player.facing;
  const targetHairAngle = Math.max(
    -0.88,
    Math.min(0.98, -localVx * 0.00155 + player.vy * 0.00058 + Math.sin(rig.poseTime * 3.5) * 0.03)
  );
  stepHairSpringChain(rig, targetHairAngle, dt);

  // Blinking logic
  if (rig.isBlinking) {
    rig.blinkDuration -= dt;
    if (rig.blinkDuration <= 0) {
      rig.isBlinking = false;
      rig.blinkTimer =
        CONFIG.art.blinkIntervalMin +
        Math.random() * (CONFIG.art.blinkIntervalMax - CONFIG.art.blinkIntervalMin);
    }
  } else {
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) {
      rig.isBlinking = true;
      rig.blinkDuration = CONFIG.art.blinkDuration;
    }
  }

  // Facial expression settles back to Condition baseline (normal when neutral/unset)
  const baselineExpr = getConditionBaselineExpression(player.condition?.kind);
  if (rig.expressionTimer > 0) {
    rig.expressionTimer -= dt;
    if (rig.expressionTimer <= 0) {
      rig.expression = baselineExpr;
    }
  } else if (rig.expression !== baselineExpr && player.condition && player.condition.kind !== 'neutral') {
    rig.expression = baselineExpr;
  }

  if (rig.hitFlashTimer > 0) {
    rig.hitFlashTimer = Math.max(0, rig.hitFlashTimer - dt);
  }
}

/**
 * Steps the coupled 4-node hair spring chain so lower segments progressively lag behind movement.
 */
export function stepHairSpringChain(rig: CharacterRig, targetRootAngle: number, dt: number): void {
  const kBase = CONFIG.art.hairSpringStiffness;
  const dBase = CONFIG.art.hairSpringDamping;
  const chain = rig.hairChain;

  if (chain.length === 0) {
    const f = (targetRootAngle - rig.hairSpring.angle) * kBase - rig.hairSpring.angularVelocity * dBase;
    rig.hairSpring.angularVelocity += f * dt;
    rig.hairSpring.angle += rig.hairSpring.angularVelocity * dt;
    return;
  }

  // Clamp substep dt so spring integration remains unconditionally stable even on large frames
  const safeDt = Math.min(0.033, Math.max(0, dt));
  for (let i = 0; i < chain.length; i++) {
    const node = chain[i];
    const prev = i > 0 ? chain[i - 1] : null;
    const goal =
      prev === null
        ? targetRootAngle
        : Math.max(-1.25, Math.min(1.25, prev.angle * 1.06 - prev.angularVelocity * 0.016));
    const k = kBase * (i === 0 ? 1.12 : Math.pow(CONFIG.art.hairChainStiffnessRatio, i));
    const damp = dBase * Math.pow(CONFIG.art.hairChainDampingRatio, i);
    const force = (goal - node.angle) * k - node.angularVelocity * damp;
    node.angularVelocity += force * safeDt;
    node.angle = Math.max(-1.35, Math.min(1.35, node.angle + node.angularVelocity * safeDt));
  }

  // Keep scalar hairSpring synced to root node for backward compatibility & replay snapshots
  rig.hairSpring.angle = chain[0].angle;
  rig.hairSpring.angularVelocity = chain[0].angularVelocity;

  // Secondary spring for ribbons / trailing accessories (slightly looser)
  const accForce =
    (targetRootAngle * 1.25 - rig.accessorySpring.angle) * (kBase * 0.72) -
    rig.accessorySpring.angularVelocity * (dBase * 0.8);
  rig.accessorySpring.angularVelocity += accForce * safeDt;
  rig.accessorySpring.angle += rig.accessorySpring.angularVelocity * safeDt;
}

/**
 * Advances a standalone CharacterRig for Character Select live 60fps animation preview.
 */
export function updatePreviewRig(
  rig: CharacterRig,
  targetPose: PoseName,
  dt: number,
  walkCycle: number,
  simulatedVx: number,
  simulatedVy: number,
  auraTarget: number,
  expression: ExpressionName = 'normal'
): void {
  if (rig.currentPose !== targetPose) {
    rig.currentPose = targetPose;
    rig.poseTime = 0;
  } else {
    rig.poseTime += dt;
  }
  rig.expression = expression;

  let desired: BonePose;
  if (rig.animActionId && rig.animFrameCursor != null) {
    sampleActionByFrameCursor(
      rig.animActionId as AnimationActionId,
      rig.animFrameCursor,
      rig.animInterpMode ?? 'smooth_snap',
      RIG_KEYFRAME_BUF
    );
    rig.animPreviewLiftPx = rig.animUsePreviewLift ? RIG_KEYFRAME_BUF.previewLiftPx : 0;
    desired = projectSampledToBonePose(RIG_KEYFRAME_BUF, { ...BASE_POSE });
  } else if (rig.animActionId) {
    sampleActionByTimeSec(
      rig.animActionId as AnimationActionId,
      rig.poseTime,
      rig.animInterpMode ?? 'smooth_snap',
      RIG_KEYFRAME_BUF
    );
    rig.animPreviewLiftPx = rig.animUsePreviewLift ? RIG_KEYFRAME_BUF.previewLiftPx : 0;
    desired = projectSampledToBonePose(RIG_KEYFRAME_BUF, { ...BASE_POSE });
  } else {
    rig.animPreviewLiftPx = 0;
    desired = computeTargetPose(targetPose, rig.poseTime, walkCycle, simulatedVy);
  }
  if (rig.squashX > 1.04 && targetPose !== 'dive' && targetPose !== 'receive') {
    const comp = Math.max(0, Math.min(1, (rig.squashX - 1.04) * 4.5));
    desired.torsoY += comp * 4.8;
    desired.leftKneeRot -= comp * 0.35;
    desired.rightKneeRot -= comp * 0.32;
  }
  const torsoDelta = desired.torsoRot - rig.blendPose.torsoRot;
  desired.headRot -= Math.max(-0.12, Math.min(0.12, torsoDelta * 0.18));
  if (expression === 'shocked') {
    desired.headRot -= 0.06;
    desired.torsoY += 1.0;
  }
  const blendRate = rig.animFrameCursor != null ? 1 : 1 - Math.exp(-16 * dt);
  const b = rig.blendPose;
  b.torsoX = lerp(b.torsoX, desired.torsoX, blendRate);
  b.torsoY = lerp(b.torsoY, desired.torsoY, blendRate);
  b.torsoRot = lerp(b.torsoRot, desired.torsoRot, blendRate);
  b.pelvisRot = lerp(b.pelvisRot ?? b.torsoRot * 0.25, desired.pelvisRot ?? desired.torsoRot * 0.25, blendRate);
  b.waistRot = lerp(b.waistRot ?? b.torsoRot * 0.35, desired.waistRot ?? desired.torsoRot * 0.35, blendRate);
  b.chestRot = lerp(b.chestRot ?? b.torsoRot * 0.4, desired.chestRot ?? desired.torsoRot * 0.4, blendRate);
  b.torsoYaw = lerp(b.torsoYaw ?? 0, desired.torsoYaw ?? 0, blendRate);
  b.headRot = lerp(b.headRot, desired.headRot, blendRate);
  b.leftShoulderRot = lerp(b.leftShoulderRot, desired.leftShoulderRot, blendRate);
  b.leftElbowRot = lerp(b.leftElbowRot, desired.leftElbowRot, blendRate);
  b.leftHandRot = lerp(b.leftHandRot ?? 0, desired.leftHandRot ?? 0, blendRate);
  b.rightShoulderRot = lerp(b.rightShoulderRot, desired.rightShoulderRot, blendRate);
  b.rightElbowRot = lerp(b.rightElbowRot, desired.rightElbowRot, blendRate);
  b.rightHandRot = lerp(b.rightHandRot ?? 0, desired.rightHandRot ?? 0, blendRate);
  b.leftHipRot = lerp(b.leftHipRot, desired.leftHipRot, blendRate);
  b.leftKneeRot = lerp(b.leftKneeRot, desired.leftKneeRot, blendRate);
  b.leftFootRot = lerp(b.leftFootRot ?? 0, desired.leftFootRot ?? 0, blendRate);
  b.rightHipRot = lerp(b.rightHipRot, desired.rightHipRot, blendRate);
  b.rightKneeRot = lerp(b.rightKneeRot, desired.rightKneeRot, blendRate);
  b.rightFootRot = lerp(b.rightFootRot ?? 0, desired.rightFootRot ?? 0, blendRate);
  const sqRate = 1 - Math.exp(-14 * dt);
  rig.squashX = lerp(rig.squashX, 1, sqRate);
  rig.squashY = lerp(rig.squashY, 1, sqRate);
  b.scaleX = rig.squashX;
  b.scaleY = rig.squashY;

  rig.skillAuraIntensity = lerp(rig.skillAuraIntensity, auraTarget, 1 - Math.exp(-10 * dt));
  rig.fatigueVisual = 0;

  const targetHairAngle = Math.max(
    -0.85,
    Math.min(0.95, -simulatedVx * 0.00145 + simulatedVy * 0.00055 + Math.sin(rig.poseTime * 3.5) * 0.04)
  );
  stepHairSpringChain(rig, targetHairAngle, dt);

  if (rig.isBlinking) {
    rig.blinkDuration -= dt;
    if (rig.blinkDuration <= 0) {
      rig.isBlinking = false;
      rig.blinkTimer =
        CONFIG.art.blinkIntervalMin +
        Math.random() * (CONFIG.art.blinkIntervalMax - CONFIG.art.blinkIntervalMin);
    }
  } else {
    rig.blinkTimer -= dt;
    if (rig.blinkTimer <= 0) {
      rig.isBlinking = true;
      rig.blinkDuration = CONFIG.art.blinkDuration;
    }
  }
}

export interface WorldPoint {
  x: number;
  y: number;
}

export interface RigWorldJoints {
  hip: WorldPoint;
  shoulder: WorldPoint;
  neck: WorldPoint;
  leftElbow: WorldPoint;
  leftHand: WorldPoint;
  rightElbow: WorldPoint;
  rightHand: WorldPoint;
}

/**
 * Computes exact world-space skeletal joint coordinates matching drawCharacter() in characterRenderer.ts.
 * Uses heightScale without squash/stretch so hitboxes stay physically stable.
 */
export function computePoseRigJoints(
  pose: BonePose,
  x: number,
  y: number,
  facing: 1 | -1,
  heightScale: number
): RigWorldJoints {
  const s = heightScale;
  const toWorld = (lx: number, ly: number): WorldPoint => ({
    x: x + facing * lx * s,
    y: y + ly * s,
  });

  const hipX = pose.torsoX;
  const hipY = -49 + pose.torsoY;
  const torsoLen = 33;
  const sinT = Math.sin(pose.torsoRot);
  const cosT = Math.cos(pose.torsoRot);

  const shoulderX = hipX + sinT * torsoLen;
  const shoulderY = hipY - cosT * torsoLen;
  const neckX = hipX + sinT * (torsoLen + 6.5);
  const neckY = hipY - cosT * (torsoLen + 6.5);

  const upperLen = 19;
  const foreLen = 18;

  // Far arm (right arm — primary spiking/serving arm)
  const rShX = shoulderX - 3;
  const rShY = shoulderY + 3;
  const rElX = rShX + Math.sin(-pose.rightShoulderRot) * upperLen;
  const rElY = rShY + Math.cos(-pose.rightShoulderRot) * upperLen;
  const rForeAngle = -pose.rightShoulderRot - pose.rightElbowRot;
  const rHandX = rElX + Math.sin(rForeAngle) * foreLen;
  const rHandY = rElY + Math.cos(rForeAngle) * foreLen;

  // Near arm (left arm)
  const lShX = shoulderX + 3;
  const lShY = shoulderY + 4;
  const lElX = lShX + Math.sin(-pose.leftShoulderRot) * upperLen;
  const lElY = lShY + Math.cos(-pose.leftShoulderRot) * upperLen;
  const lForeAngle = -pose.leftShoulderRot - pose.leftElbowRot;
  const lHandX = lElX + Math.sin(lForeAngle) * foreLen;
  const lHandY = lElY + Math.cos(lForeAngle) * foreLen;

  return {
    hip: toWorld(hipX, hipY),
    shoulder: toWorld(shoulderX, shoulderY),
    neck: toWorld(neckX, neckY),
    leftElbow: toWorld(lElX, lElY),
    leftHand: toWorld(lHandX, lHandY),
    rightElbow: toWorld(rElX, rElY),
    rightHand: toWorld(rHandX, rHandY),
  };
}

/**
 * Computes world-space rig joint positions from a player's live blended pose.
 */
export function computeRigWorldJoints(player: PlayerEntity): RigWorldJoints {
  return computePoseRigJoints(
    player.rig.blendPose,
    player.x,
    player.y,
    player.facing,
    player.data.heightScale
  );
}
