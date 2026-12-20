import { ensureConditionState, isPlayerImmuneToConditionId } from './conditionSystem.ts';
import type { PlayerEntity, TeamSide } from './types.ts';

// Team Momentum / Fever Mode & Shield-Break Morale Loop (The Spike Cross feel)
// Pure, deterministic module — zero DOM/Canvas.

export const FEVER_MAX = 100;
export const FEVER_DURATION_SEC = 8.0;

export const FEVER_GAINS = {
  perfect_receive: 14,
  one_touch: 16,
  shut_down: 22,
  super_spike: 12,
  point_scored: 18,
  streak_bonus: 10,
} as const;

export type FeverGainKind = Exclude<keyof typeof FEVER_GAINS, 'streak_bonus'>;

export interface TeamFeverState {
  left: number;
  right: number;
  leftActiveTimer: number;
  rightActiveTimer: number;
  leftStreak: number;
  rightStreak: number;
}

export interface FeverTeamBonuses {
  active: boolean;
  speedMult: number;
  jumpMult: number;
  shieldRegenPerSec: number;
}

export interface FeverHudState {
  left: number;
  right: number;
  leftActive: boolean;
  rightActive: boolean;
  leftRemainingSec: number;
  rightRemainingSec: number;
}

export function createInitialTeamFeverState(): TeamFeverState {
  return {
    left: 0,
    right: 0,
    leftActiveTimer: 0,
    rightActiveTimer: 0,
    leftStreak: 0,
    rightStreak: 0,
  };
}

/**
 * Adds Fever gauge for `team`. Returns `{ activated: true }` on the exact moment Fever Mode triggers!
 */
export function addTeamFever(
  state: TeamFeverState,
  team: TeamSide,
  kind: FeverGainKind
): { amountAdded: number; activated: boolean; gauge: number } {
  let amount = FEVER_GAINS[kind];

  if (kind === 'point_scored') {
    if (team === 'left') {
      state.leftStreak += 1;
      state.rightStreak = 0;
      if (state.leftStreak >= 2) amount += FEVER_GAINS.streak_bonus;
    } else {
      state.rightStreak += 1;
      state.leftStreak = 0;
      if (state.rightStreak >= 2) amount += FEVER_GAINS.streak_bonus;
    }
  }

  const isAlreadyActive = team === 'left' ? state.leftActiveTimer > 0 : state.rightActiveTimer > 0;
  if (isAlreadyActive) {
    // Extend active Fever slightly on big highlight plays (capped at FEVER_DURATION_SEC)
    const ext = Math.min(1.1, amount * 0.045);
    if (team === 'left') {
      state.leftActiveTimer = Math.min(FEVER_DURATION_SEC, state.leftActiveTimer + ext);
    } else {
      state.rightActiveTimer = Math.min(FEVER_DURATION_SEC, state.rightActiveTimer + ext);
    }
    return { amountAdded: amount, activated: false, gauge: FEVER_MAX };
  }

  if (team === 'left') {
    state.left = Math.min(FEVER_MAX, state.left + amount);
    if (state.left >= FEVER_MAX) {
      state.left = FEVER_MAX;
      state.leftActiveTimer = FEVER_DURATION_SEC;
      return { amountAdded: amount, activated: true, gauge: FEVER_MAX };
    }
    return { amountAdded: amount, activated: false, gauge: state.left };
  } else {
    state.right = Math.min(FEVER_MAX, state.right + amount);
    if (state.right >= FEVER_MAX) {
      state.right = FEVER_MAX;
      state.rightActiveTimer = FEVER_DURATION_SEC;
      return { amountAdded: amount, activated: true, gauge: FEVER_MAX };
    }
    return { amountAdded: amount, activated: false, gauge: state.right };
  }
}

export function tickTeamFever(state: TeamFeverState, dt: number): void {
  const safeDt = Math.max(0, dt);
  if (state.leftActiveTimer > 0) {
    state.leftActiveTimer = Math.max(0, state.leftActiveTimer - safeDt);
    state.left = (state.leftActiveTimer / FEVER_DURATION_SEC) * FEVER_MAX;
  }
  if (state.rightActiveTimer > 0) {
    state.rightActiveTimer = Math.max(0, state.rightActiveTimer - safeDt);
    state.right = (state.rightActiveTimer / FEVER_DURATION_SEC) * FEVER_MAX;
  }
}

export function getTeamFeverBonuses(state: TeamFeverState, team: TeamSide): FeverTeamBonuses {
  const active = team === 'left' ? state.leftActiveTimer > 0 : state.rightActiveTimer > 0;
  if (!active) {
    return { active: false, speedMult: 1.0, jumpMult: 1.0, shieldRegenPerSec: 0 };
  }
  return {
    active: true,
    speedMult: 1.08,
    jumpMult: 1.06,
    shieldRegenPerSec: 5.5,
  };
}

export function toTeamFeverHudState(state: TeamFeverState): FeverHudState {
  return {
    left: Math.round(state.left),
    right: Math.round(state.right),
    leftActive: state.leftActiveTimer > 0,
    rightActive: state.rightActiveTimer > 0,
    leftRemainingSec: Number(state.leftActiveTimer.toFixed(1)),
    rightRemainingSec: Number(state.rightActiveTimer.toFixed(1)),
  };
}

/**
 * Consecutive Shield Breaks (>= 2 in a rally) drain team morale into 'discouraged' pressure
 * until relieved by a clean save, One-Touch, Kill Block, or point scored.
 */
export function applyShieldBreakMoraleDip(
  teamPlayers: readonly PlayerEntity[],
  rallyBreakCount: number
): boolean {
  if (rallyBreakCount < 2) return false;
  let dippedAny = false;
  for (const p of teamPlayers) {
    if (isPlayerImmuneToConditionId(p.data.id, 'discouraged')) continue;
    const cond = ensureConditionState(p);
    cond.meters.discouraged = Math.min(100, cond.meters.discouraged + (rallyBreakCount >= 3 ? 65 : 42));
    if (cond.kind !== 'discouraged' && (rallyBreakCount >= 2 && cond.meters.discouraged >= 75)) {
      cond.kind = 'discouraged';
      cond.remainingRallies = 2;
      cond.lastTransitionReason = 'consecutive_shield_break';
      dippedAny = true;
    }
  }
  return dippedAny;
}

/**
 * Clutch rescue (PERFECT receive, ONE TOUCH!, SHUT DOWN!, or scoring a point) breaks team
 * slump, clearing 'discouraged' morale and sparking momentum comeback!
 */
export function applyMoraleRelief(
  teamPlayers: readonly PlayerEntity[],
  reason: 'perfect_receive' | 'one_touch' | 'shut_down' | 'point_scored'
): boolean {
  let relievedAny = false;
  for (const p of teamPlayers) {
    const cond = ensureConditionState(p);
    cond.meters.discouraged = Math.max(0, cond.meters.discouraged - 45);
    if (cond.kind === 'discouraged') {
      cond.kind = 'neutral';
      cond.remainingRallies = 0;
      cond.lastTransitionReason = `morale_relief_${reason}`;
      relievedAny = true;
    }
    if (reason === 'shut_down' || reason === 'point_scored') {
      cond.meters.engaged = Math.min(100, cond.meters.engaged + 24);
    }
  }
  return relievedAny;
}
