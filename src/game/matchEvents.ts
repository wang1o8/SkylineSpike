import type {
  AttackType,
  BlockOutcomeKind,
  BlockQuality,
  FaultReason,
  ServeType,
  SpikeVariant,
  TeamSide,
  TimingBias,
  TimingGrade,
} from './types';

// Pure, zero-DOM, synchronous typed Match Event Bus shared by both offline VolleyballEngine
// and server-authoritative AuthoritativeVolleyballSim.
// Enables Characteristics (Phase 2), Condition/Psychology (Phase 3), and telemetry hooks
// to subscribe cleanly without hard-coding character logic inside the simulation loop.

export interface ServeTossEvent {
  team: TeamSide;
  playerId: string;
  serveType: ServeType;
  ballX: number;
  ballY: number;
  skillEnhanced: boolean;
}

export interface ApproachStartEvent {
  team: TeamSide;
  playerId: string;
  x: number;
  momentum: number;
  isEnergize: boolean;
}

export interface JumpTakeoffEvent {
  team: TeamSide;
  playerId: string;
  x: number;
  y: number;
  vy: number;
  jumpHeightMult: number;
  approachMomentum: number;
}

export interface SpikeContactEvent {
  team: TeamSide;
  playerId: string;
  attackType: AttackType;
  spikeVariant: SpikeVariant | null;
  grade: TimingGrade;
  timingBias: TimingBias;
  contactHeightMeters: number;
  speedPx: number;
  spin: number;
  slidingPiercePower: number;
  isThunderSpike: boolean;
  isChanceBallCounter: boolean;
  ballX: number;
  ballY: number;
}

export interface BlockContactEvent {
  team: TeamSide;
  playerId: string;
  outcome: BlockOutcomeKind;
  quality: BlockQuality;
  timingBias: TimingBias;
  incomingSpeedPx: number;
  outgoingSpeedPx: number;
  shieldDamage: number;
  isBlockBreak: boolean;
  ballX: number;
  ballY: number;
}

export interface ReceiveContactEvent {
  team: TeamSide;
  playerId: string;
  grade: TimingGrade;
  timingBias: TimingBias;
  incomingSpeedPx: number;
  shieldDamage: number;
  shieldRemaining: number;
  shieldBroken: boolean;
  shieldBreakLevel?: 0 | 1 | 2 | 3;
  isChanceBall: boolean;
  isHeavyDig: boolean;
  ballX: number;
  ballY: number;
}

export interface DiveSaveEvent {
  team: TeamSide;
  playerId: string;
  grade: TimingGrade;
  incomingSpeedPx: number;
  slidingPiercePower: number;
  degraded: boolean;
  ballX: number;
  ballY: number;
}

export interface TouchRegisteredEvent {
  team: TeamSide;
  playerId: string;
  touchCount: number;
  isBlock: boolean;
  fault: FaultReason | null;
}

export interface RallyStartEvent {
  servingTeam: TeamSide;
  serverId: string;
  leftScore: number;
  rightScore: number;
}

export interface PointScoredEvent {
  pointWinner: TeamSide;
  reason: FaultReason;
  isAce: boolean;
  leftScore: number;
  rightScore: number;
  winner: TeamSide | null;
}

export interface MatchEventMap {
  onServeToss: ServeTossEvent;
  onApproachStart: ApproachStartEvent;
  onJumpTakeoff: JumpTakeoffEvent;
  onSpikeContact: SpikeContactEvent;
  onBlockContact: BlockContactEvent;
  onReceiveContact: ReceiveContactEvent;
  onDiveSave: DiveSaveEvent;
  onTouchRegistered: TouchRegisteredEvent;
  onRallyStart: RallyStartEvent;
  onPointScored: PointScoredEvent;
}

export type MatchEventName = keyof MatchEventMap;
export type MatchEventListener<K extends MatchEventName> = (payload: MatchEventMap[K]) => void;

export class MatchEventBus {
  private listeners = new Map<MatchEventName, Set<(payload: unknown) => void>>();

  public on<K extends MatchEventName>(
    event: K,
    listener: MatchEventListener<K>
  ): () => void {
    let bucket = this.listeners.get(event);
    if (!bucket) {
      bucket = new Set();
      this.listeners.set(event, bucket);
    }
    bucket.add(listener as (payload: unknown) => void);
    return () => {
      this.off(event, listener);
    };
  }

  public once<K extends MatchEventName>(
    event: K,
    listener: MatchEventListener<K>
  ): () => void {
    const wrapper: MatchEventListener<K> = (payload) => {
      this.off(event, wrapper);
      listener(payload);
    };
    return this.on(event, wrapper);
  }

  public off<K extends MatchEventName>(
    event: K,
    listener: MatchEventListener<K>
  ): void {
    const bucket = this.listeners.get(event);
    if (!bucket) return;
    bucket.delete(listener as (payload: unknown) => void);
    if (bucket.size === 0) {
      this.listeners.delete(event);
    }
  }

  public emit<K extends MatchEventName>(event: K, payload: MatchEventMap[K]): void {
    const bucket = this.listeners.get(event);
    if (!bucket || bucket.size === 0) return;
    // Snapshot listeners so an unsubscribe inside a handler never skips siblings
    const snapshot = Array.from(bucket);
    for (let i = 0; i < snapshot.length; i++) {
      snapshot[i](payload);
    }
  }

  public listenerCount(event?: MatchEventName): number {
    if (event) {
      return this.listeners.get(event)?.size ?? 0;
    }
    let total = 0;
    for (const bucket of this.listeners.values()) {
      total += bucket.size;
    }
    return total;
  }

  public clear(): void {
    this.listeners.clear();
  }
}
