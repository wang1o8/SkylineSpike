import type { PlayerEntity, TeamSide } from '../types.ts';
import {
  ensureCharState,
  getActiveCharacteristics,
  PRIMITIVE_HANDLERS,
  type CharacteristicModifierAccumulator,
  type CharacteristicQueryContext,
} from './primitives.ts';

// Pure Characteristic modifier aggregator.
// Queries every unlocked Characteristic primitive on a player's kit and merges their
// deterministic gameplay modifiers without hard-coding character IDs.

export type CharacteristicModifiers = CharacteristicModifierAccumulator;

export function createNeutralCharacteristicModifiers(): CharacteristicModifiers {
  return {
    attackMult: 1,
    jumpMult: 1,
    speedMult: 1,
    spinBonus: 0,
    spinMult: 1,
    feintSpinOverride: null,
    feintDepthBonusPx: 0,
    slidingPiercePower: 0,
    blockBreakBonus: 0,
    unbreakableBlock: false,
    shieldDamageMult: 1,
    timingWindowMult: 1,
    blockHeightMult: 1,
    blockWidthMult: 1,
    blockReboundMult: 1,
    serveSpeedMult: 1,
    serveFloatMult: 1,
    defenseErrorMult: 1,
    airGravityScale: 1,
    auraIntensityFloor: 0,
    staminaCostMult: 1,
    teammateSpikeStaminaMult: 1,
    quickAngleSteepenDeg: 0,
    teamTempoOnSet: false,
    teamTempoBuffDurationSec: 0,
    enableSweetSpot: false,
    aimTargetX: null,
    skyballServeActive: false,
    isThunderSpike: false,
    isDoubleSpikeLow: false,
    isTopspinFeint: false,
    isCutSpike: false,
    isFullBodySpike: false,
    isToolBlockShot: false,
    trailVfxId: null,
    activeCallouts: [],
  };
}

export function getCharacteristicModifiers(
  player: PlayerEntity,
  queryCtx: CharacteristicQueryContext = {}
): CharacteristicModifiers {
  const acc = createNeutralCharacteristicModifiers();
  const active = getActiveCharacteristics(player);
  if (active.length > 0) {
    const state = ensureCharState(player);
    for (let i = 0; i < active.length; i++) {
      const spec = active[i];
      const handler = PRIMITIVE_HANDLERS[spec.primitive];
      handler?.computeModifiers?.(player, state, spec, queryCtx, acc);
    }
  }
  const specMods = player.data.specModifiers;
  if (specMods) {
    if (specMods.blockBreakBonus) {
      acc.blockBreakBonus += specMods.blockBreakBonus;
    }
    if (specMods.shieldDamageBonus) {
      acc.shieldDamageMult *= 1 + specMods.shieldDamageBonus;
    }
  }
  return acc;
}

/**
 * Aggregates team-wide passive/rally/stack aura buffs contributed by teammates
 * (e.g., Celeste Celestial Alignment, Nana Upper Hand, Hinata Sunshine).
 */
export function getTeamCharacteristicModifiers(
  players: readonly PlayerEntity[],
  team: TeamSide
): {
  attackMult: number;
  jumpMult: number;
  speedMult: number;
  defenseErrorMult: number;
  timingWindowMult: number;
} {
  let attackMult = 1;
  let jumpMult = 1;
  let speedMult = 1;
  let defenseErrorMult = 1;
  let timingWindowMult = 1;

  for (let i = 0; i < players.length; i++) {
    const mate = players[i];
    if (mate.data.team !== team) continue;
    const state = mate.charState;
    if (!state) continue;
    const active = getActiveCharacteristics(mate);
    for (let j = 0; j < active.length; j++) {
      const spec = active[j];
      const p = spec.params;
      if (!p) continue;
      if (spec.primitive === 'ace_blocker_stack' && p.teamWide === true) {
        const stacks = state.stacks.celestial ?? state.stacks.ace_blocker ?? 0;
        if (stacks > 0) {
          const atkPer = typeof p.teamAttackPerStack === 'number' ? p.teamAttackPerStack : 0.02;
          const jmpPer = typeof p.teamJumpPerStack === 'number' ? p.teamJumpPerStack : 0.02;
          attackMult *= 1 + stacks * atkPer;
          jumpMult *= 1 + stacks * jmpPer;
        }
      } else if (
        spec.primitive === 'rally_buff' &&
        (state.rallyActive || p.triggerMode === 'passive_tempo') &&
        p.teamWide === true
      ) {
        if (typeof p.teamAttackMult === 'number') attackMult *= p.teamAttackMult;
        if (typeof p.teamSpeedMult === 'number') speedMult *= p.teamSpeedMult;
        if (typeof p.teamDefenseErrorMult === 'number') defenseErrorMult *= p.teamDefenseErrorMult;
        if (typeof p.teamTimingWindowMult === 'number') timingWindowMult *= p.teamTimingWindowMult;
      } else if (spec.primitive === 'stance_switch') {
        const paradoxStacks = state.stacks.paradox_echo ?? 0;
        const perStack = mate.data.specModifiers?.paradoxEchoTeamBuffPerStack ?? 0;
        if (paradoxStacks > 0 && perStack > 0) {
          attackMult *= 1 + paradoxStacks * perStack;
          speedMult *= 1 + paradoxStacks * perStack;
        }
      }
    }
  }

  return { attackMult, jumpMult, speedMult, defenseErrorMult, timingWindowMult };
}
