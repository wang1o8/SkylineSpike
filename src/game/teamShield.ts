import { getConditionGameplayModifiers } from './conditionSystem.ts';
import { CONFIG } from './config.ts';
import type {
  CharacterData,
  PlayerEntity,
  TeamShieldHudState,
  TeamShieldState,
  TeamSide,
  TimingGrade,
} from './types';

// Pure Team Guard Shield & Dive Sliding Pierce module — zero DOM dependencies.
// Shared between VolleyballEngine (offline) and AuthoritativeVolleyballSim (online).

export interface ReceiveShieldResolution {
  shieldDamage: number;
  shieldRemaining: number;
  maxShield: number;
  shieldBroken: boolean;
  shieldBreakLevel: 0 | 1 | 2 | 3;
  breakTriggerCounted: boolean;
  isChanceBall: boolean;
  effectiveGrade: TimingGrade;
  /** True when defending team's Shield is in the yellow/red zone (< 35%) causing imperfect out-of-system receives. */
  lowShieldDegraded: boolean;
  /** True when a low-shield standing receive pops straight over the net as an opponent Chance Ball! */
  isOverpass: boolean;
  /** 0.35..1.0 pass stability factor (1.0 when Shield >= 35%). */
  passQualityFactor: number;
}

export interface DiveSlidingPierceResolution {
  effectiveGrade: TimingGrade;
  degraded: boolean;
  degradeTiers: number;
  pushScale: number;
}

/**
 * Computes a team's maximum Guard Shield from the average Defense stat of its roster.
 */
export function computeTeamMaxShield(roster: ReadonlyArray<CharacterData>): number {
  if (roster.length === 0) return CONFIG.teamShield.baseMax;
  let sumDef = 0;
  for (let i = 0; i < roster.length; i++) {
    sumDef += roster[i].attributes.defense;
  }
  const avgDef = sumDef / roster.length;
  const delta = (avgDef - CONFIG.characterBalance.baselineStat) / 100;
  const raw = CONFIG.teamShield.baseMax * (1 + delta * CONFIG.teamShield.defenseStatScale);
  return Math.max(60, Math.round(raw));
}

export function createInitialTeamShieldState(
  leftRoster: ReadonlyArray<CharacterData>,
  rightRoster: ReadonlyArray<CharacterData>
): TeamShieldState {
  const maxLeft = computeTeamMaxShield(leftRoster);
  const maxRight = computeTeamMaxShield(rightRoster);
  return {
    left: maxLeft,
    right: maxRight,
    maxLeft,
    maxRight,
    leftBrokenTimer: 0,
    rightBrokenTimer: 0,
    leftChanceBallActive: false,
    rightChanceBallActive: false,
    leftRallyBreakCount: 0,
    rightRallyBreakCount: 0,
    leftBreakCooldown: 0,
    rightBreakCooldown: 0,
    leftBrokenInRally: false,
    rightBrokenInRally: false,
  };
}

/**
 * Computes Guard Shield damage taken on a normal grounded Bump/Receive.
 * Scales with incoming ball speed + attacker's Attack stat, mitigated by defender's Defense stat.
 */
export function computeReceiveShieldDamage(
  defender: PlayerEntity,
  incomingSpeedPx: number,
  attackerAttack: number,
  grade: TimingGrade,
  attackerShieldDamageMult: number = 1
): number {
  const cfg = CONFIG.teamShield;
  const baseStat = CONFIG.characterBalance.baselineStat;
  const speedRatio = Math.max(0.35, incomingSpeedPx / cfg.receiveSpeedRef);
  const atkFactor = 1 + ((attackerAttack - baseStat) / 100) * cfg.attackWeight;
  const defStat = defender.data.attributes.defense;
  const defFactor = Math.max(
    0.55,
    1 + ((defStat - baseStat) / 100) * cfg.defenseMitigationScale
  );
  const gradeMult = cfg.gradeDrainMult[grade];
  const dmgMult = Math.max(0.4, attackerShieldDamageMult);
  const defenderCondMult = getConditionGameplayModifiers(defender.condition?.kind).receiveShieldDamageMult;
  const specMitigation = Math.max(
    0.5,
    1 - (defender.data.specModifiers?.shieldMitigationBonus ?? 0)
  );
  const raw =
    (cfg.baseReceiveDrain *
      speedRatio *
      atkFactor *
      gradeMult *
      dmgMult *
      defenderCondMult *
      specMitigation) /
    defFactor;
  const skillCapBoost = dmgMult > 1 ? Math.min(cfg.skillMaxDrainMult, dmgMult) : 1;
  const maxDrain = Math.round(
    cfg.maxDrainPerReceive * skillCapBoost * Math.max(1, defenderCondMult)
  );
  return Math.max(cfg.minDrainPerReceive, Math.min(maxDrain, Math.round(raw)));
}

/**
 * Applies a standard Bump/Receive hit to the defending team's Guard Shield.
 * - Depleting shield to 0 (or receiving while depleted) triggers an escalating Shield Break (Tier 1..3).
 * - Uses a 0.45s trigger cooldown so multi-contact frames do not inflate break tiers prematurely.
 * - Receiving cleanly while shield >= 50% has a chance to trigger Chance Ball (high clean arc + counter boost).
 */
export function applyReceiveToTeamShield(
  state: TeamShieldState,
  defender: PlayerEntity,
  incomingSpeedPx: number,
  attackerAttack: number,
  grade: TimingGrade,
  randomFn: () => number = Math.random,
  attackerShieldDamageMult: number = 1
): ReceiveShieldResolution {
  const team = defender.data.team;
  const prevShield = team === 'left' ? state.left : state.right;
  const maxShield = team === 'left' ? state.maxLeft : state.maxRight;
  const prevRatio = maxShield > 0 ? prevShield / maxShield : 0;

  const shieldDamage = computeReceiveShieldDamage(
    defender,
    incomingSpeedPx,
    attackerAttack,
    grade,
    attackerShieldDamageMult
  );
  const nextShield = Math.max(0, prevShield - shieldDamage);
  const shieldBroken = nextShield <= 0;

  let shieldBreakLevel: 0 | 1 | 2 | 3 = 0;
  let breakTriggerCounted = false;

  if (team === 'left') {
    state.left = nextShield;
    if (shieldBroken) {
      state.leftBrokenTimer = CONFIG.teamShield.shieldBreakDisplaySec;
      state.leftChanceBallActive = false;
      state.leftBrokenInRally = true;
      if (state.leftBreakCooldown <= 0) {
        state.leftRallyBreakCount = Math.min(9, state.leftRallyBreakCount + 1);
        state.leftBreakCooldown = CONFIG.teamShield.breakTriggerCooldownSec;
        breakTriggerCounted = true;
      }
      const effectiveCount = Math.max(1, state.leftRallyBreakCount);
      shieldBreakLevel = effectiveCount >= 3 ? 3 : effectiveCount === 2 ? 2 : 1;
    }
  } else {
    state.right = nextShield;
    if (shieldBroken) {
      state.rightBrokenTimer = CONFIG.teamShield.shieldBreakDisplaySec;
      state.rightChanceBallActive = false;
      state.rightBrokenInRally = true;
      if (state.rightBreakCooldown <= 0) {
        state.rightRallyBreakCount = Math.min(9, state.rightRallyBreakCount + 1);
        state.rightBreakCooldown = CONFIG.teamShield.breakTriggerCooldownSec;
        breakTriggerCounted = true;
      }
      const effectiveCount = Math.max(1, state.rightRallyBreakCount);
      shieldBreakLevel = effectiveCount >= 3 ? 3 : effectiveCount === 2 ? 2 : 1;
    }
  }

  if (shieldBroken) {
    return {
      shieldDamage,
      shieldRemaining: 0,
      maxShield,
      shieldBroken: true,
      shieldBreakLevel,
      breakTriggerCounted,
      isChanceBall: false,
      effectiveGrade: 'BAD',
      lowShieldDegraded: true,
      isOverpass: false,
      passQualityFactor: 0.35,
    };
  }

  const nextRatio = maxShield > 0 ? nextShield / maxShield : 0;
  const lowShieldThreshold = 0.35;
  const lowShieldDegraded = nextRatio < lowShieldThreshold;
  const passQualityFactor = lowShieldDegraded
    ? Math.max(0.35, 0.35 + (nextRatio / lowShieldThreshold) * 0.65)
    : 1.0;

  // Low-Shield Overpass (Chance Ball popped directly over the net to opponent):
  // Applies fairly to BOTH teams when Shield < 35% against fast incoming attacks,
  // with a slight extra pressure bonus when AI Shield < 30%.
  let isOverpass = false;
  if (lowShieldDegraded && incomingSpeedPx >= 640) {
    const severity = 1 - nextRatio / lowShieldThreshold; // 0..1 as shield drops 35% -> 0%
    const gradeRisk =
      grade === 'PERFECT' ? (nextRatio < 0.16 ? 0.12 : 0) : grade === 'GOOD' ? 0.55 : grade === 'NORMAL' ? 1.0 : 1.35;
    const aiPressureBonus = !defender.data.isHuman && nextRatio < 0.30 ? 0.10 : 0;
    const speedBonus = Math.min(0.18, Math.max(0, (incomingSpeedPx - 640) / 1400));
    const overpassChance = Math.min(0.72, (0.14 + severity * 0.42 + speedBonus) * gradeRisk + aiPressureBonus);
    if (overpassChance > 0 && randomFn() < overpassChance) {
      isOverpass = true;
      // Grant the opponent a live Chance Ball counter window!
      if (team === 'left') {
        state.rightChanceBallActive = true;
      } else {
        state.leftChanceBallActive = true;
      }
    }
  }

  let isChanceBall = false;
  if (!isOverpass && prevRatio >= CONFIG.teamShield.chanceBallMinShieldRatio && grade !== 'BAD') {
    const chance =
      CONFIG.teamShield.chanceBallBaseChance +
      (grade === 'PERFECT' ? CONFIG.teamShield.chanceBallPerfectBonusChance : 0);
    if (randomFn() < chance) {
      isChanceBall = true;
      if (team === 'left') {
        state.leftChanceBallActive = true;
      } else {
        state.rightChanceBallActive = true;
      }
    }
  }

  return {
    shieldDamage,
    shieldRemaining: nextShield,
    maxShield,
    shieldBroken: false,
    shieldBreakLevel: 0,
    breakTriggerCounted: false,
    isChanceBall,
    effectiveGrade: grade,
    lowShieldDegraded,
    isOverpass,
    passQualityFactor,
  };
}

/**
 * Reduces a team's escalating break counter by 1 when they clear the net with active Shield (> 0).
 * While Shield remains depleted (0), the break counter is preserved so consecutive broken receives
 * escalate cleanly from Tier 1 -> Tier 2 -> Tier 3 across the rally.
 */
export function reduceRallyBreakCountOnNetClear(state: TeamShieldState, team: TeamSide): number {
  if (team === 'left') {
    if (state.left <= 0) return state.leftRallyBreakCount;
    state.leftRallyBreakCount = Math.max(0, state.leftRallyBreakCount - 1);
    return state.leftRallyBreakCount;
  }
  if (state.right <= 0) return state.rightRallyBreakCount;
  state.rightRallyBreakCount = Math.max(0, state.rightRallyBreakCount - 1);
  return state.rightRallyBreakCount;
}

/**
 * Evaluates Dive/Slide interaction with incoming slidingPiercePower.
 * Dive NEVER drains Team Guard Shield, but high slidingPiercePower degrades save precision.
 */
export function computeDiveSlidingPierce(
  grade: TimingGrade,
  slidingPiercePower: number
): DiveSlidingPierceResolution {
  if (!Number.isFinite(slidingPiercePower) || slidingPiercePower <= 0.01) {
    return {
      effectiveGrade: grade,
      degraded: false,
      degradeTiers: 0,
      pushScale: 1.0,
    };
  }

  const degradeTiers = slidingPiercePower >= 1.5 ? 2 : slidingPiercePower >= 0.5 ? 1 : 0;
  const order: readonly TimingGrade[] = ['PERFECT', 'GOOD', 'NORMAL', 'BAD'];
  const idx = order.indexOf(grade);
  const nextIdx = Math.min(order.length - 1, Math.max(0, idx) + degradeTiers);
  const effectiveGrade = order[nextIdx];

  return {
    effectiveGrade,
    degraded: nextIdx > idx,
    degradeTiers: nextIdx - idx,
    pushScale: 1 + Math.min(0.65, slidingPiercePower * 0.35),
  };
}

/**
 * Applies Guard Shield damage to the blocking team when a spike triggers Block Break on the net.
 * Clamped at >= 1 so Block Break never triggers an unfair mid-air Shield Break.
 */
export function applyBlockBreakShieldDamage(
  state: TeamShieldState,
  blocker: PlayerEntity,
  incomingSpeedPx: number,
  attackerAttack: number,
  attackerShieldDamageMult: number = 1
): { shieldDamage: number; shieldRemaining: number; shieldBroken: boolean } {
  const baseDamage = computeReceiveShieldDamage(
    blocker,
    incomingSpeedPx,
    attackerAttack,
    'NORMAL',
    attackerShieldDamageMult
  );
  const shieldDamage = Math.max(
    4,
    Math.round(baseDamage * CONFIG.block.breakShieldDamageFraction)
  );
  const team = blocker.data.team;
  const prev = team === 'left' ? state.left : state.right;
  const next = prev <= 0 ? 0 : Math.max(1, prev - shieldDamage);
  const appliedDamage = Math.max(0, prev - next);

  if (team === 'left') {
    state.left = next;
  } else {
    state.right = next;
  }

  return {
    shieldDamage: appliedDamage,
    shieldRemaining: next,
    shieldBroken: false,
  };
}

/**
 * Heals (or drains if negative) a team's Guard Shield clamped to [0, max].
 */
export function healTeamShield(
  state: TeamShieldState,
  team: TeamSide,
  amountOrFraction: number,
  isFraction: boolean = false
): number {
  const max = team === 'left' ? state.maxLeft : state.maxRight;
  const prev = team === 'left' ? state.left : state.right;
  const delta = isFraction ? Math.round(max * amountOrFraction) : Math.round(amountOrFraction);
  const next = Math.max(0, Math.min(max, prev + delta));
  if (team === 'left') {
    state.left = next;
    if (next > 0) {
      state.leftBrokenTimer = 0;
      state.leftRallyBreakCount = 0;
      state.leftBreakCooldown = 0;
    }
  } else {
    state.right = next;
    if (next > 0) {
      state.rightBrokenTimer = 0;
      state.rightRallyBreakCount = 0;
      state.rightBreakCooldown = 0;
    }
  }
  return next - prev;
}

/**
 * Permanently adjusts a team's maximum Guard Shield for the current match and adds the delta to current shield.
 */
export function adjustTeamMaxShield(
  state: TeamShieldState,
  team: TeamSide,
  delta: number
): number {
  const rounded = Math.round(delta);
  if (team === 'left') {
    state.maxLeft = Math.max(40, state.maxLeft + rounded);
    state.left = Math.max(0, Math.min(state.maxLeft, state.left + Math.max(0, rounded)));
    return state.maxLeft;
  } else {
    state.maxRight = Math.max(40, state.maxRight + rounded);
    state.right = Math.max(0, Math.min(state.maxRight, state.right + Math.max(0, rounded)));
    return state.maxRight;
  }
}

/**
 * Consumes a team's active Chance Ball counter-attack bonus when they execute a spike in the same rally.
 */
export function consumeChanceBallBonus(state: TeamShieldState, team: TeamSide): boolean {
  if (team === 'left' && state.leftChanceBallActive) {
    state.leftChanceBallActive = false;
    return true;
  }
  if (team === 'right' && state.rightChanceBallActive) {
    state.rightChanceBallActive = false;
    return true;
  }
  return false;
}

/**
 * Restores Team Guard Shield after a point ends and resets escalating rally break counters.
 * Point-losing team restores significantly more shield (extra if they suffered a Shield Break).
 */
export function recoverTeamShieldBetweenPoints(
  state: TeamShieldState,
  pointWinner: TeamSide
): void {
  const leftRatio =
    pointWinner === 'left'
      ? CONFIG.teamShield.winnerPointRestoreRatio
      : state.leftBrokenInRally
        ? CONFIG.teamShield.loserBrokenRestoreRatio
        : CONFIG.teamShield.loserPointRestoreRatio;
  const rightRatio =
    pointWinner === 'right'
      ? CONFIG.teamShield.winnerPointRestoreRatio
      : state.rightBrokenInRally
        ? CONFIG.teamShield.loserBrokenRestoreRatio
        : CONFIG.teamShield.loserPointRestoreRatio;

  state.left = Math.min(state.maxLeft, Math.round(state.left + state.maxLeft * leftRatio));
  state.right = Math.min(state.maxRight, Math.round(state.right + state.maxRight * rightRatio));
  state.leftBrokenTimer = 0;
  state.rightBrokenTimer = 0;
  state.leftChanceBallActive = false;
  state.rightChanceBallActive = false;
  state.leftRallyBreakCount = 0;
  state.rightRallyBreakCount = 0;
  state.leftBreakCooldown = 0;
  state.rightBreakCooldown = 0;
  state.leftBrokenInRally = false;
  state.rightBrokenInRally = false;
}

export function tickTeamShieldTimers(state: TeamShieldState, dt: number): void {
  if (state.leftBrokenTimer > 0) {
    state.leftBrokenTimer = Math.max(0, state.leftBrokenTimer - dt);
  }
  if (state.rightBrokenTimer > 0) {
    state.rightBrokenTimer = Math.max(0, state.rightBrokenTimer - dt);
  }
  if (state.leftBreakCooldown > 0) {
    state.leftBreakCooldown = Math.max(0, state.leftBreakCooldown - dt);
  }
  if (state.rightBreakCooldown > 0) {
    state.rightBreakCooldown = Math.max(0, state.rightBreakCooldown - dt);
  }
}

export function toTeamShieldHudState(state: TeamShieldState): TeamShieldHudState {
  return {
    left: Math.round(state.left),
    right: Math.round(state.right),
    maxLeft: Math.round(state.maxLeft),
    maxRight: Math.round(state.maxRight),
    leftBroken: state.left <= 0 || state.leftBrokenTimer > 0,
    rightBroken: state.right <= 0 || state.rightBrokenTimer > 0,
    leftChanceBall: state.leftChanceBallActive,
    rightChanceBall: state.rightChanceBallActive,
    leftRallyBreakCount: state.leftRallyBreakCount,
    rightRallyBreakCount: state.rightRallyBreakCount,
  };
}
