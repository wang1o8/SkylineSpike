import type { MatchEventBus, MatchEventMap, MatchEventName } from '../matchEvents.ts';
import type { BallEntity, InputSnapshot, PlayerEntity, TeamShieldState } from '../types.ts';
import {
  ensureCharState,
  getActiveCharacteristics,
  PRIMITIVE_HANDLERS,
  resetPlayerCharacteristicsOnLanding,
  type CharacteristicInputOutcome,
} from './primitives.ts';

// Pure, zero-DOM Characteristic Runtime shared by Offline VolleyballEngine and
// Online AuthoritativeVolleyballSim. Subscribes to MatchEventBus, ticks per-player
// CharacterRuntimeState deterministically, and handles human/AI characteristic inputs.

const SUBSCRIBED_EVENTS: readonly MatchEventName[] = [
  'onServeToss',
  'onApproachStart',
  'onJumpTakeoff',
  'onSpikeContact',
  'onBlockContact',
  'onReceiveContact',
  'onDiveSave',
  'onTouchRegistered',
  'onRallyStart',
  'onPointScored',
] as const;

export class CharacteristicRuntime {
  private readonly unsubscribers: Array<() => void> = [];

  constructor(
    private readonly bus: MatchEventBus,
    private readonly getPlayers: () => readonly PlayerEntity[],
    private readonly getBall: () => BallEntity,
    private readonly getTeamShield?: () => TeamShieldState | null
  ) {
    for (let i = 0; i < SUBSCRIBED_EVENTS.length; i++) {
      const eventName = SUBSCRIBED_EVENTS[i];
      const unsub = this.bus.on(eventName, (payload) => {
        this.dispatchEvent(eventName, payload);
      });
      this.unsubscribers.push(unsub);
    }
  }

  public dispose(): void {
    for (let i = 0; i < this.unsubscribers.length; i++) {
      this.unsubscribers[i]();
    }
    this.unsubscribers.length = 0;
  }

  public tickCharacteristics(dt: number, isRallyActive: boolean): void {
    const players = this.getPlayers();
    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      const state = ensureCharState(player);
      const slowTimer = typeof state.flags.pressureSlowTimer === 'number' ? state.flags.pressureSlowTimer : 0;
      if (slowTimer > 0) {
        const nextTimer = Math.max(0, slowTimer - dt);
        state.flags.pressureSlowTimer = nextTimer;
        if (nextTimer <= 0) {
          state.flags.pressureSlowMult = 1;
        }
      }
      const active = getActiveCharacteristics(player);
      if (active.length === 0) {
        if (state.airSwingCooldown > 0) {
          state.airSwingCooldown = Math.max(0, state.airSwingCooldown - dt);
        }
        continue;
      }
      for (let j = 0; j < active.length; j++) {
        const spec = active[j];
        PRIMITIVE_HANDLERS[spec.primitive]?.onTick?.(player, state, spec, dt, isRallyActive);
      }
    }
  }

  public handleCharacteristicInput(
    player: PlayerEntity,
    input: InputSnapshot,
    dt: number
  ): CharacteristicInputOutcome {
    const outcome: CharacteristicInputOutcome = {};
    const active = getActiveCharacteristics(player);
    if (active.length === 0) return outcome;
    const state = ensureCharState(player);
    for (let i = 0; i < active.length; i++) {
      const spec = active[i];
      PRIMITIVE_HANDLERS[spec.primitive]?.onInput?.(player, state, spec, input, dt, outcome);
    }
    return outcome;
  }

  public onPlayerLanding(player: PlayerEntity): void {
    resetPlayerCharacteristicsOnLanding(player);
  }

  public resetForRally(): void {
    const players = this.getPlayers();
    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      const state = ensureCharState(player);
      state.flags.tempoStaminaMult = 1;
      state.flags.releasedFeint = false;
      state.flags.orbitalShift = false;
      state.flags.pressureSlowTimer = 0;
      state.flags.pressureSlowMult = 1;
      state.aimTargetX = null;
      const active = getActiveCharacteristics(player);
      if (active.length === 0) {
        state.charging = false;
        state.gauge = 0;
        state.fullHoldTimer = 0;
        state.jumpHeightMult = 1;
        state.airSwingCount = 0;
        state.airSwingCooldown = 0;
        state.isSecondAirSwing = false;
        state.rallyActive = false;
        state.midairChargeRatio = 0;
        continue;
      }
      for (let j = 0; j < active.length; j++) {
        const spec = active[j];
        PRIMITIVE_HANDLERS[spec.primitive]?.onRallyReset?.(player, state, spec);
      }
    }
  }

  private dispatchEvent<K extends MatchEventName>(
    eventName: K,
    payload: MatchEventMap[K]
  ): void {
    const players = this.getPlayers();
    const ball = this.getBall();
    const teamShield = this.getTeamShield ? this.getTeamShield() : null;

    // Broadcast events (onPointScored, onRallyStart) reach all players so team/match passives react
    const targetPlayerId =
      eventName === 'onPointScored' || eventName === 'onRallyStart'
        ? null
        : 'playerId' in payload
          ? payload.playerId
          : 'serverId' in payload
            ? payload.serverId
            : null;

    for (let i = 0; i < players.length; i++) {
      const player = players[i];
      const isTeamBlockBreakListener =
        eventName === 'onBlockContact' &&
        (payload as MatchEventMap['onBlockContact']).isBlockBreak &&
        (payload as MatchEventMap['onBlockContact']).team === player.data.team;

      if (targetPlayerId !== null && player.data.id !== targetPlayerId && !isTeamBlockBreakListener) {
        continue;
      }
      const active = getActiveCharacteristics(player);
      if (active.length === 0) continue;
      const state = ensureCharState(player);
      for (let j = 0; j < active.length; j++) {
        const spec = active[j];
        if (spec.triggers && spec.triggers.length > 0 && !spec.triggers.includes(eventName)) {
          continue;
        }
        // When forwarding team block-break to non-blocker teammates, only fire team-reactive specs
        if (
          targetPlayerId !== null &&
          player.data.id !== targetPlayerId &&
          spec.params?.reactToTeamBlockBreak !== true
        ) {
          continue;
        }
        PRIMITIVE_HANDLERS[spec.primitive]?.onEvent?.({
          player,
          state,
          spec,
          ball,
          players,
          teamShield,
          eventName,
          payload,
        });
      }
    }

    if (eventName === 'onPointScored') {
      this.resetForRally();
    }
  }
}
