import { CONFIG } from './config.ts';
import type {
  FaultReason,
  MatchRulesState,
  TeamSide,
  TimingBias,
  TimingEvaluation,
  TimingGrade,
} from './types';

// Pure volleyball match rules engine — zero DOM or Canvas dependencies for fast unit testing.

export function oppositeTeam(team: TeamSide): TeamSide {
  return team === 'left' ? 'right' : 'left';
}

export function createInitialRulesState(initialServingTeam: TeamSide = 'left'): MatchRulesState {
  return {
    leftScore: 0,
    rightScore: 0,
    targetScore: CONFIG.rules.baseTargetScore,
    servingTeam: initialServingTeam,
    leftServerIndex: 0, // Hana serves first on player team
    rightServerIndex: 0, // Sora serves first on rival team
    touchTeam: null,
    touchCount: 0,
    lastPointWinner: null,
    lastFaultReason: null,
    winner: null,
  };
}

export interface TouchOutcome {
  state: MatchRulesState;
  fault: FaultReason | null;
  pointWinner: TeamSide | null;
}

/**
 * Registers a ball contact by a team.
 * Blocks do NOT count toward the 3-touch limit (resetting touchCount to 0 for that team).
 */
export function registerBallTouch(
  state: MatchRulesState,
  team: TeamSide,
  isBlock: boolean
): TouchOutcome {
  if (state.winner !== null) {
    return { state, fault: null, pointWinner: null };
  }

  if (isBlock) {
    return {
      state: {
        ...state,
        touchTeam: team,
        touchCount: 0,
      },
      fault: null,
      pointWinner: null,
    };
  }

  const nextCount = state.touchTeam === team ? state.touchCount + 1 : 1;

  if (nextCount > CONFIG.rules.maxTouchesPerTeam) {
    const pointWinner = oppositeTeam(team);
    const scored = awardPoint(state, pointWinner, 'FOUR_TOUCHES');
    return {
      state: {
        ...scored,
        touchTeam: team,
        touchCount: nextCount,
      },
      fault: 'FOUR_TOUCHES',
      pointWinner,
    };
  }

  return {
    state: {
      ...state,
      touchTeam: team,
      touchCount: nextCount,
    },
    fault: null,
    pointWinner: null,
  };
}

/**
 * Resolves a ball landing on the floor at coordinate landX.
 * Determines FLOOR_HIT vs OUT_OF_BOUNDS and awards the point.
 */
export function resolveFloorLanding(
  state: MatchRulesState,
  landX: number,
  lastTouchTeam: TeamSide | null
): { state: MatchRulesState; pointWinner: TeamSide; reason: FaultReason } {
  const { leftBoundX, rightBoundX, netX } = CONFIG.court;

  // Out of bounds: the team that touched the ball last loses the point
  if (landX < leftBoundX || landX > rightBoundX) {
    const faultTeam: TeamSide = lastTouchTeam ?? state.servingTeam;
    const pointWinner = oppositeTeam(faultTeam);
    return {
      state: awardPoint(state, pointWinner, 'OUT_OF_BOUNDS'),
      pointWinner,
      reason: 'OUT_OF_BOUNDS',
    };
  }

  // Ball landed inside left court -> right team wins the point
  if (landX < netX) {
    return {
      state: awardPoint(state, 'right', 'FLOOR_HIT'),
      pointWinner: 'right',
      reason: 'FLOOR_HIT',
    };
  }

  // Ball landed inside right court -> left team wins the point
  return {
    state: awardPoint(state, 'left', 'FLOOR_HIT'),
    pointWinner: 'left',
    reason: 'FLOOR_HIT',
  };
}

/**
 * Resolves a net touch fault committed by offendingTeam.
 */
export function resolveNetFault(
  state: MatchRulesState,
  offendingTeam: TeamSide
): { state: MatchRulesState; pointWinner: TeamSide; reason: FaultReason } {
  const pointWinner = oppositeTeam(offendingTeam);
  return {
    state: awardPoint(state, pointWinner, 'NET_FAULT'),
    pointWinner,
    reason: 'NET_FAULT',
  };
}

/**
 * Awards a point to pointWinner, handles Deuce target escalation, win detection,
 * and transfers serve ownership (rotating server index on side-out).
 */
export function awardPoint(
  state: MatchRulesState,
  pointWinner: TeamSide,
  reason: FaultReason
): MatchRulesState {
  if (state.winner !== null) {
    return state;
  }

  const leftScore = state.leftScore + (pointWinner === 'left' ? 1 : 0);
  const rightScore = state.rightScore + (pointWinner === 'right' ? 1 : 0);

  let targetScore = state.targetScore;
  let winner: TeamSide | null = null;

  // Deuce rule: if both teams are within 1 point of the current winning target, raise target by 1.
  if (leftScore >= targetScore - 1 && rightScore >= targetScore - 1) {
    targetScore += 1;
  }

  if (leftScore >= targetScore) {
    winner = 'left';
  } else if (rightScore >= targetScore) {
    winner = 'right';
  }

  // Side-out rotation: if serve changes hands, rotate the new serving team's server index.
  let leftServerIndex = state.leftServerIndex;
  let rightServerIndex = state.rightServerIndex;
  if (state.servingTeam !== pointWinner) {
    if (pointWinner === 'left') {
      leftServerIndex = (leftServerIndex + 1) % 3;
    } else {
      rightServerIndex = (rightServerIndex + 1) % 3;
    }
  }

  return {
    ...state,
    leftScore,
    rightScore,
    targetScore,
    servingTeam: pointWinner,
    leftServerIndex,
    rightServerIndex,
    lastPointWinner: pointWinner,
    lastFaultReason: reason,
    winner,
  };
}

/**
 * Resets rally-specific touch counters before the next serve starts.
 */
export function resetRallyTouches(state: MatchRulesState): MatchRulesState {
  return {
    ...state,
    touchTeam: null,
    touchCount: 0,
  };
}

/**
 * Evaluates jump-peak timing grade (4-tier: PERFECT / GOOD / NORMAL / BAD)
 * based on vertical velocity magnitude at contact, scaled by Technique timingWindowMult.
 */
export function evaluateJumpTiming(
  vy: number,
  timingWindowMult: number = 1.0
): 'PERFECT' | 'GOOD' | 'NORMAL' | 'BAD' {
  const absVy = Math.abs(vy);
  if (absVy <= CONFIG.timing.perfectVyMax * timingWindowMult) return 'PERFECT';
  if (absVy <= CONFIG.timing.goodVyMax * timingWindowMult) return 'GOOD';
  if (absVy <= CONFIG.timing.normalVyMax * timingWindowMult) return 'NORMAL';
  return 'BAD';
}

/**
 * Evaluates combined jump-apex + hand-contact alignment timing for spikes,
 * scaled by character Technique & active team tempo buffs.
 */
export function evaluateSpikeTiming(
  playerVy: number,
  ballY: number,
  idealHandY: number,
  timingWindowMult: number = 1.0
): 'PERFECT' | 'GOOD' | 'NORMAL' | 'BAD' {
  const absVy = Math.abs(playerVy);
  const alignErr = Math.abs(ballY - idealHandY);

  if (
    absVy <= CONFIG.timing.perfectVyMax * timingWindowMult &&
    alignErr <= CONFIG.timing.perfectAlignMaxPx * timingWindowMult
  ) {
    return 'PERFECT';
  }
  if (
    absVy <= CONFIG.timing.goodVyMax * timingWindowMult &&
    alignErr <= CONFIG.timing.goodAlignMaxPx * timingWindowMult
  ) {
    return 'GOOD';
  }
  if (
    absVy <= CONFIG.timing.normalVyMax * timingWindowMult &&
    alignErr <= CONFIG.timing.normalAlignMaxPx
  ) {
    return 'NORMAL';
  }
  return 'BAD';
}

/**
 * Evaluates serve toss timing grade (4-tier: PERFECT / GOOD / NORMAL / BAD)
 * based on normalized progress (0..1, 0.5 = apex), scaled by Technique.
 */
export function evaluateServeTiming(
  progress: number,
  timingWindowMult: number = 1.0
): TimingGrade {
  const dist = Math.abs(progress - 0.5);
  if (dist <= CONFIG.timing.servePerfectWindow * timingWindowMult) return 'PERFECT';
  if (dist <= CONFIG.timing.serveGoodWindow * timingWindowMult) return 'GOOD';
  if (dist <= CONFIG.timing.serveNormalWindow * timingWindowMult) return 'NORMAL';
  return 'BAD';
}

/**
 * Evaluates jump-peak timing with signed early/perfect/late bias.
 * Negative vy means still ascending (early); positive vy means descending past apex (late).
 */
export function evaluateJumpTimingWithBias(
  vy: number,
  timingWindowMult: number = 1.0
): TimingEvaluation {
  const grade = evaluateJumpTiming(vy, timingWindowMult);
  const timingBias: TimingBias = grade === 'PERFECT' ? 'perfect' : vy < 0 ? 'early' : 'late';
  return { grade, timingBias };
}

/**
 * Evaluates spike contact timing with signed early/perfect/late bias.
 * Preserves exact TimingGrade thresholds from evaluateSpikeTiming().
 */
export function evaluateSpikeTimingWithBias(
  playerVy: number,
  ballY: number,
  idealHandY: number,
  timingWindowMult: number = 1.0
): TimingEvaluation {
  const grade = evaluateSpikeTiming(playerVy, ballY, idealHandY, timingWindowMult);
  if (grade === 'PERFECT') {
    return { grade, timingBias: 'perfect' };
  }
  const perfectVy = CONFIG.timing.perfectVyMax * timingWindowMult;
  const timingBias: TimingBias =
    Math.abs(playerVy) > perfectVy
      ? playerVy < 0
        ? 'early'
        : 'late'
      : ballY < idealHandY
        ? 'early'
        : 'late';
  return { grade, timingBias };
}

/**
 * Evaluates net block timing with signed early/perfect/late bias.
 * Blocker still rising steeply or hands below rising ball = early; falling past apex = late.
 */
export function evaluateBlockTimingWithBias(
  blockerVy: number,
  ballY: number,
  handTopY: number,
  blockPerfectWindowMult: number = 1.0
): TimingEvaluation {
  const perfVy = CONFIG.block.perfectVyWindow * blockPerfectWindowMult;
  const perfHeight = CONFIG.block.perfectHeightWindow * blockPerfectWindowMult;
  const absVy = Math.abs(blockerVy);
  const handsHighEnough = handTopY <= ballY + perfHeight;

  let grade: TimingGrade;
  if ((absVy <= perfVy || blockerVy < 0) && handsHighEnough) {
    grade = absVy <= perfVy * 0.85 ? 'PERFECT' : 'GOOD';
  } else if (absVy <= perfVy * 1.45 && handTopY <= ballY + perfHeight * 1.9) {
    grade = 'NORMAL';
  } else {
    grade = 'BAD';
  }

  let timingBias: TimingBias = 'perfect';
  if (grade !== 'PERFECT') {
    if (blockerVy > perfVy * 0.65) {
      timingBias = 'late';
    } else if (blockerVy < -perfVy * 0.65 || !handsHighEnough) {
      timingBias = 'early';
    } else {
      timingBias = blockerVy <= 0 ? 'early' : 'late';
    }
  }

  return { grade, timingBias };
}

/**
 * Evaluates serve toss timing with signed early/perfect/late bias.
 */
export function evaluateServeTimingWithBias(
  progress: number,
  timingWindowMult: number = 1.0
): TimingEvaluation {
  const grade = evaluateServeTiming(progress, timingWindowMult);
  const timingBias: TimingBias =
    grade === 'PERFECT' ? 'perfect' : progress < 0.5 ? 'early' : 'late';
  return { grade, timingBias };
}
