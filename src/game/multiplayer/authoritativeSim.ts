import { TeamAICoordinator } from '../ai.ts';
import {
  CharacteristicRuntime,
  createInitialCharacterRuntimeState,
  ensureCharState,
  findCharacteristic,
  getCharacteristicModifiers,
  getSpecNum,
  hasCharacteristic,
} from '../characteristics/index.ts';
import { getCharacterById } from '../characters.ts';
import {
  activatePlayerSkill,
  canActivateSkill,
  computeMaxStamina,
  consumeActionStamina,
  consumeArmedSkill,
  consumeSkillForServe,
  getCharacterGameplayModifiers,
  restoreBetweenRallyStamina,
  tickCharacterTimersAndStamina,
} from '../characterSystem.ts';
import { advanceAction, armAction } from './actions.ts';
import { holdReceive, onlineVelocity } from '../courtMotion.ts';
import { CONFIG } from '../config.ts';
import { ConditionSystem, createInitialConditionState } from '../conditionSystem.ts';
import { resolveCharacterBreakthroughScaling } from '../progression.ts';
import { resolveSpecializationModifiers } from '../specialization.ts';
import {
  beginLandingRecovery,
  stepApproachAndJumpState,
  stepUniversalJumpCharge,
  computeEffectiveAirGravity,
  computeSpikeJumpVelocity,
} from '../jumpController.ts';
import { MatchEventBus } from '../matchEvents.ts';
import {
  computeAttackLaunch,
  computeDiveSaveLaunch,
  computeReceiveLaunch,
  computeServeLaunch,
  computeSetLaunch,
  computeSpikeVariantLaunch,
  resolveBlockContact,
  resolveHumanSpikePlan,
  resolveSpikeDepthBand,
} from '../mechanics.ts';
import {
  computeContactHeightMeters,
  createBallEntity,
  predictBallTrajectory,
  stepBallPhysics,
} from '../physics.ts';
import { createInitialRig, updatePlayerRig } from '../rig.ts';
import {
  computeServeJumpVelocity,
  computeServeTimingProgress,
  computeServeTossParams,
  getServeTossOrigin, getServeZoneBounds, stepServeMovement,
} from '../serveController.ts';
import {
  awardPoint,
  createInitialRulesState,
  evaluateSpikeTimingWithBias,
  evaluateSpikeTiming,
  registerBallTouch,
  resetRallyTouches,
  resolveFloorLanding,
} from '../rules.ts';
import {
  applyBlockBreakShieldDamage,
  applyReceiveToTeamShield,
  computeDiveSlidingPierce,
  consumeChanceBallBonus,
  createInitialTeamShieldState,
  recoverTeamShieldBetweenPoints,
  reduceRallyBreakCountOnNetClear,
  tickTeamShieldTimers,
  toTeamShieldHudState,
} from '../teamShield.ts';
import type {
  BallEntity,
  CharacterData,
  Difficulty,
  MatchRulesState,
  PlayerEntity,
  PlayerRole,
  PoseName,
  RallyPhase,
  ServeType,
  SetStyle,
  SpikeVariant,
  TeamShieldState,
  TeamSide,
  TimingGrade,
} from '../types.ts';
import {
  createNetBallSnapshot,
  type NetMatchEvent,
  type NetMatchSnapshot,
  type PlayerInputFrame,
  type RoomSeatState,
} from './protocol.ts';

// Server-Authoritative 60Hz Headless Volleyball Simulation.
// Zero DOM or Canvas dependencies: runs identically in Node.js multiplayer rooms and unit tests.
// Clients send only validated PlayerInputFrames; the server exclusively computes ball physics,
// contacts, skills, faults, and scoring.

const SEAT_ROLES: readonly PlayerRole[] = ['WS', 'S', 'MB', 'WS', 'S', 'MB'];

interface SeatInputRuntime {
  latest: PlayerInputFrame;
  prevJump: boolean;
  prevAction: boolean;
  prevSkill: boolean;
  prevSpike: boolean;
  prevRcv: boolean;
  prevSlide: boolean;
  prevBlock: boolean;
  prevFeint: boolean;
  pendingJump: boolean;
  pendingAction: boolean;
  pendingSkill: boolean;
  pendingSpike: boolean;
  pendingRcv: boolean;
  pendingSlide: boolean;
  pendingBlock: boolean;
  pendingFeint: boolean;
  actionHoldSec: number;
  jumpHoldSec: number;
  spikeHoldSec: number;
  rcvHoldSec: number;
  blockHoldSec: number;
  hybridServeAirTimer: number;
}

function createNeutralInput(): PlayerInputFrame {
  return {
    seq: 0,
    left: false,
    right: false,
    jump: false,
    action: false,
    skill: false,
    axisX: 0,
    axisY: 0,
    clientTime: 0,
  };
}

function createServerPlayerEntity(
  seat: RoomSeatState,
  seedIdx: number
): PlayerEntity {
  const base = getCharacterById(seat.characterId);
  const role = SEAT_ROLES[seat.seatIndex];
  const btLevel = Math.max(0, Math.min(5, Math.floor(seat.breakthroughLevel ?? 0)));
  const btScaling = resolveCharacterBreakthroughScaling(base.id, role, btLevel);
  const baseTotalStats =
    base.attributes.attack +
    base.attributes.defense +
    base.attributes.jump +
    base.attributes.speed +
    base.attributes.technique +
    base.attributes.serve +
    base.attributes.block +
    base.attributes.stamina;

  const specMods =
    seat.specAllocatedPoints && Object.keys(seat.specAllocatedPoints).length > 0
      ? resolveSpecializationModifiers(
          role,
          base.id,
          {
            unlockedNodes: seat.specUnlockedNodes ?? Object.keys(seat.specAllocatedPoints),
            activePresetIndex: seat.specPresetIndex ?? 0,
            presets: [
              { id: 'spec_1', name: 'Preset 1', allocations: { ...seat.specAllocatedPoints } },
              { id: 'spec_2', name: 'Preset 2', allocations: { ...seat.specAllocatedPoints } },
              { id: 'spec_3', name: 'Preset 3', allocations: { ...seat.specAllocatedPoints } },
            ],
          },
          baseTotalStats,
          btLevel,
          seat.specPresetIndex ?? 0
        )
      : undefined;

  const minFloor = CONFIG.characterBalance.weakeningMinStat;
  const maxCeil =
    base.rarity === 'SS'
      ? CONFIG.characterBalance.ssRuntimeMaxStat
      : CONFIG.characterBalance.runtimeMaxStat;
  const clampAttr = (val: number): number =>
    Math.max(minFloor, Math.min(maxCeil, Math.round(val)));

  const baseSetting = base.attributes.setting ?? base.attributes.technique;
  const attributes = {
    attack: clampAttr(
      base.attributes.attack +
        (btScaling.statBonus.attack ?? 0) +
        (specMods?.statBonus.attack ?? 0)
    ),
    defense: clampAttr(
      base.attributes.defense +
        (btScaling.statBonus.defense ?? 0) +
        (specMods?.statBonus.defense ?? 0)
    ),
    jump: clampAttr(
      base.attributes.jump +
        (btScaling.statBonus.jump ?? 0) +
        (specMods?.statBonus.jump ?? 0)
    ),
    speed: clampAttr(
      base.attributes.speed +
        (btScaling.statBonus.speed ?? 0) +
        (specMods?.statBonus.speed ?? 0)
    ),
    technique: clampAttr(
      base.attributes.technique +
        (btScaling.statBonus.technique ?? 0) +
        (specMods?.statBonus.technique ?? 0)
    ),
    serve: clampAttr(
      base.attributes.serve +
        (btScaling.statBonus.serve ?? 0) +
        (specMods?.statBonus.serve ?? 0)
    ),
    block: clampAttr(
      base.attributes.block +
        (btScaling.statBonus.block ?? 0) +
        (specMods?.statBonus.block ?? 0)
    ),
    stamina: clampAttr(
      base.attributes.stamina +
        (btScaling.statBonus.stamina ?? 0) +
        (specMods?.statBonus.stamina ?? 0)
    ),
    setting: clampAttr(
      baseSetting +
        (btScaling.statBonus.setting ?? btScaling.statBonus.technique ?? 0) +
        (specMods?.statBonus.setting ?? specMods?.statBonus.technique ?? 0)
    ),
  };

  const mergedParamOverrides: Record<string, number> = {
    ...btScaling.paramOverrides,
  };
  if (specMods) {
    for (const [k, delta] of Object.entries(specMods.paramDeltas)) {
      if (typeof delta === 'number' && Number.isFinite(delta)) {
        mergedParamOverrides[k] = (mergedParamOverrides[k] ?? 0) + delta;
      }
    }
    for (const [k, val] of Object.entries(specMods.paramOverrides)) {
      if (typeof val === 'number' && Number.isFinite(val)) {
        mergedParamOverrides[k] = val;
      }
    }
  }

  const data: CharacterData = {
    ...base,
    id: `seat_${seat.seatIndex}_${base.id}`,
    team: seat.team,
    role,
    isHuman: !seat.isAi && seat.connected && seat.clientId !== null,
    attributes,
    stats: {
      power: attributes.attack,
      jump: attributes.jump,
      speed: attributes.speed,
      control: attributes.technique,
    },
    breakthroughLevel: btLevel,
    resolvedParamOverrides: mergedParamOverrides,
    activeSpecPresetIndex: seat.specPresetIndex ?? 0,
    specModifiers: specMods,
  };
  const maxStamina = computeMaxStamina(data);
  const startX = CONFIG.formation[seat.team][role];
  const facing: 1 | -1 = seat.team === 'left' ? 1 : -1;

  return {
    data,
    x: startX,
    y: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    facing,
    grounded: true,
    jumpPeakY: CONFIG.court.floorY,
    jumpTime: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
    spikeBufferTimer: 0,
    spikeDepthOverride: null,
    pendingIsFeint: false,
    actionBufferTimer: 0,
    actionCooldown: 0,
    animLockTimer: 0,
    lockedPose: null,
    spikePhase: 'none',
    spikePhaseTimer: 0,
    actionAnimKind: 'none',
    actionAnimPhase: 'none',
    actionAnimTimer: 0,
    activeAttackType: null,
    blockingActiveTimer: 0,
    stamina: maxStamina,
    maxStamina,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: startX,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(seedIdx * 0.37),
    prevX: startX,
    prevY: CONFIG.court.floorY,
    charState: createInitialCharacterRuntimeState(btLevel),
    condition: createInitialConditionState(base.id, true),
  };
}

export class AuthoritativeVolleyballSim {
  public readonly roomCode: string;
  public readonly events = new MatchEventBus();
  public readonly characteristics: CharacteristicRuntime;
  public readonly conditionSystem: ConditionSystem;
  public tick: number = 0;
  public rallyPhase: RallyPhase = 'serve_ready';
  public rules: MatchRulesState;
  public teamShield: TeamShieldState;
  public ball: BallEntity;
  public players: PlayerEntity[];

  private seats: RoomSeatState[];
  private control = new Map<string, { epoch: number; tick: number }>();

  public switchPlayer(id: string, epoch: number, role?: RoomSeatState['role']): boolean {
    const current = this.seats.find(s => s.clientId === id && s.connected && !s.isAi);
    const last = this.control.get(id);
    if (!current || epoch !== (last?.epoch ?? 0) ||
        (last && (this.tick - last.tick) * CONFIG.canvas.fixedDt < 0.2)) return false;
    const order = ['WS', 'MB', 'S'];
    const roles = role ? [role] : [1, 2].map(i => order[(order.indexOf(current.role) + i) % 3]);
    const next = roles.map(r => this.seats.find(s => s.team === current.team &&
      s.role === r && s.isAi && !s.clientId)).find(Boolean);
    if (!next) return false;
    // Swap controllers only. Lobby reservations, characters and physics stay in place.
    for (const key of ['clientId', 'isAi', 'connected', 'playerName', 'pingMs'] as const) {
      const old = current[key];
      Object.assign(current, { [key]: next[key] });
      Object.assign(next, { [key]: old });
    }
    const outgoing = this.players[current.seatIndex];
    outgoing.data.isHuman = false;
    outgoing.receiveStanceActive = outgoing.jumpChargeActive = false;
    outgoing.receiveStanceHoldSec = outgoing.jumpChargeHoldSec = 0;
    this.players[next.seatIndex].data.isHuman = true;
    this.control.set(id, { epoch: epoch + 1, tick: this.tick });
    this.inputsByClient.delete(id);
    return true;
  }
  private ai: TeamAICoordinator;
  private aiBlockCommitted = new Set<PlayerEntity>();
  private difficulty: Difficulty;
  private inputsByClient: Map<string, SeatInputRuntime> = new Map();
  private lastProcessedSeqByClient: Record<string, number> = {};
  private phaseTimer: number = 0;
  private serveWaitTimer: number = 0;
  private activeServeType: ServeType = 'standing';
  private serveTossElapsed: number = 0;
  private serveTossIdealTime: number = CONFIG.serves.standing.idealContactTime;
  private serveTossMaxTimeout: number = 2.8;
  private serveSkillEnhanced: boolean = false;
  private serveChargeRatio: number = 0;
  private pendingEvents: NetMatchEvent[] = [];
  private randomFn: () => number;

  constructor(
    roomCode: string,
    seats: RoomSeatState[],
    targetScore: number = CONFIG.rules.baseTargetScore,
    difficulty: Difficulty = 'normal',
    randomFn: () => number = Math.random
  ) {
    this.roomCode = roomCode;
    this.seats = seats.map((s) => ({ ...s }));
    this.difficulty = difficulty;
    this.randomFn = randomFn;
    this.ai = new TeamAICoordinator();
    this.rules = {
      ...createInitialRulesState('left'),
      targetScore: Math.max(3, Math.min(15, targetScore)),
    };
    this.players = this.seats.map((s, idx) => createServerPlayerEntity(s, idx));
    this.teamShield = createInitialTeamShieldState(
      this.players.filter((p) => p.data.team === 'left').map((p) => p.data),
      this.players.filter((p) => p.data.team === 'right').map((p) => p.data)
    );
    this.ball = createBallEntity(CONFIG.court.leftBoundX + 26, CONFIG.court.floorY - 96);
    this.characteristics = new CharacteristicRuntime(
      this.events,
      () => this.players,
      () => this.ball,
      () => this.teamShield
    );
    this.conditionSystem = new ConditionSystem(
      this.events,
      () => this.players,
      () => this.ball
    );
    this.setupServePositions();
  }

  /**
   * Synchronizes seat connection status (e.g. when a player disconnects or reconnects mid-match).
   * Disconnected human seats seamlessly receive AI assistance until the player reconnects.
   */
  public syncSeats(nextSeats: RoomSeatState[]): void {
    // Reconnection updates the controller wherever it currently plays.
    for (const seat of this.seats) {
      if (!seat.clientId) continue;
      const owner = nextSeats.find(s => s.clientId === seat.clientId);
      seat.connected = Boolean(owner?.connected);
      if (!seat.connected) {
        this.inputsByClient.delete(seat.clientId);
        if (!owner) {
          seat.isAi = true;
          seat.clientId = null;
        }
      }
    }
    for (let i = 0; i < this.players.length; i++) {
      const seat = this.seats[i];
      if (!seat) continue;
      this.players[i].data.isHuman = !seat.isAi && seat.connected && seat.clientId !== null;
    }
  }

  /**
   * Queues the latest validated client input frame. Monotonically ignores stale sequence numbers.
   */
  public submitInput(clientId: string, frame: PlayerInputFrame): boolean {
    if ((frame.controlEpoch ?? 0) !== (this.control.get(clientId)?.epoch ?? 0)) return false;
    const prevSeq = this.inputsByClient.get(clientId)?.latest.seq ?? this.lastProcessedSeqByClient[clientId] ?? -1;
    if (!Number.isSafeInteger(frame.seq) || frame.seq <= prevSeq) return false;

    const existing = this.inputsByClient.get(clientId);
    if (!existing) {
      this.inputsByClient.set(clientId, {
        latest: { ...frame },
        prevJump: false,
        prevAction: false,
        prevSkill: false,
        prevSpike: false,
        prevRcv: false,
        prevSlide: false,
        prevBlock: false,
        prevFeint: false,
        pendingJump: Boolean(frame.jump),
        pendingAction: Boolean(frame.action),
        pendingSkill: Boolean(frame.skill),
        pendingSpike: Boolean(frame.spike),
        pendingRcv: Boolean(frame.rcv),
        pendingSlide: Boolean(frame.slide),
        pendingBlock: Boolean(frame.block),
        pendingFeint: Boolean(frame.feint),
        actionHoldSec: 0,
        jumpHoldSec: 0,
        spikeHoldSec: 0,
        rcvHoldSec: 0,
        blockHoldSec: 0,
        hybridServeAirTimer: 0,
      });
    } else {
      // Latch rising edges so 1-frame pulses (J/K/L/Q & mobile taps) are never overwritten before step()
      if (frame.jump && !existing.latest.jump) existing.pendingJump = true;
      if (frame.action && !existing.latest.action) existing.pendingAction = true;
      if (frame.skill && !existing.latest.skill) existing.pendingSkill = true;
      if (frame.spike && !existing.latest.spike) existing.pendingSpike = true;
      if (frame.rcv && !existing.latest.rcv) existing.pendingRcv = true;
      if (frame.slide) existing.pendingSlide = true;
      if (frame.block && !existing.latest.block) existing.pendingBlock = true;
      if (frame.feint) existing.pendingFeint = true;
      existing.latest = { ...frame };
    }

    return true;
  }

  public isFinished(): boolean {
    return this.rules.winner !== null;
  }

  public drainEvents(): NetMatchEvent[] {
    if (this.pendingEvents.length === 0) return [];
    const out = this.pendingEvents;
    this.pendingEvents = [];
    return out;
  }

  private getServerPlayer(): PlayerEntity {
    const teamPlayers = this.players.filter((p) => p.data.team === this.rules.servingTeam);
    const idx =
      this.rules.servingTeam === 'left'
        ? this.rules.leftServerIndex % teamPlayers.length
        : this.rules.rightServerIndex % teamPlayers.length;
    return teamPlayers[idx] ?? teamPlayers[0];
  }

  private setupServePositions(): void {
    this.ai.reset();
    this.aiBlockCommitted.clear();
    this.inputsByClient.clear();
    this.rules = resetRallyTouches(this.rules);
    this.rallyPhase = 'serve_ready';
    this.serveWaitTimer = 0;
    this.serveTossElapsed = 0;
    this.serveSkillEnhanced = false;
    this.serveChargeRatio = 0;
    this.activeServeType = 'standing';
    this.phaseTimer = 0;

    const server = this.getServerPlayer();
    for (const p of this.players) {
      const homeX = CONFIG.formation[p.data.team][p.data.role];
      p.x = homeX;
      p.y = CONFIG.court.floorY;
      p.prevX = p.x;
      p.prevY = p.y;
      p.vx = 0;
      p.vy = 0;
      p.grounded = true;
      p.facing = p.data.team === 'left' ? 1 : -1;
      p.actionCooldown = 0;
      p.staggerTimer = 0;
      p.animLockTimer = 0;
      p.lockedPose = null;
      p.blockingActiveTimer = 0;
      p.receiveStanceActive = false;
      p.receiveStanceHoldSec = 0;
      p.spikePhase = 'none';
      p.jumpChargeActive = p.jumpChargePeakBoom = p.spikeInputLocked = false;
      p.jumpChargeRatio = p.jumpChargeHoldSec = p.jumpBufferTimer = 0;
      p.approachStage = 'IDLE';
      p.spikeWindowPhase = 'none';
      p.spikeBufferTimer = 0;
      p.pendingActionIntent = null;
      p.pendingActionTimer = 0;
      p.activeAttackType = null;
      restoreBetweenRallyStamina(p);
    }

    server.x = getServeZoneBounds(server.data.team).readyX;
    server.prevX = server.x;

    this.ball = createBallEntity(
      server.x + server.facing * 20,
      CONFIG.court.floorY - 94
    );
    this.ball.active = true;
    this.ball.inPlay = false;
    this.ball.lastTouchTeam = server.data.team;

    this.events.emit('onRallyStart', {
      servingTeam: this.rules.servingTeam,
      serverId: server.data.id,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
    });
  }

  private startServeToss(
    server: PlayerEntity,
    serveType: ServeType
  ): void {
    this.activeServeType = serveType;
    this.serveTossElapsed = 0;
    this.serveSkillEnhanced = consumeSkillForServe(server) !== null;
    const tossParams = computeServeTossParams(server, serveType, this.serveSkillEnhanced);
    this.serveTossIdealTime = tossParams.idealContactTime;
    this.serveTossMaxTimeout = tossParams.maxTossTimeout;
    const origin = getServeTossOrigin(server);
    this.ball.x = origin.x;
    this.ball.y = origin.y;
    this.ball.vx = tossParams.vx;
    this.ball.vy = tossParams.vy;
    this.ball.spin = 0;
    this.ball.angularVelocity = 0;
    this.ball.inPlay = true;
    this.ball.active = true;
    this.ball.isServeBall = true;
    this.ball.isFloatServe = serveType === 'float';
    this.ball.isSkyballServe = false;
    this.ball.straightFlightActive = false;
    this.ball.straightFlightOrigTeam = null;
    this.ball.lastTouchTeam = server.data.team;
    this.ball.lastTouchPlayerId = server.data.id;
    this.ball.contactLockTimer = 0.08;
    server.lockedPose = 'serve_toss';
    server.animLockTimer = 0.24;
    this.rallyPhase = 'serve_tossed';
    this.events.emit('onServeToss', {
      team: server.data.team,
      playerId: server.data.id,
      serveType,
      ballX: this.ball.x,
      ballY: this.ball.y,
      skillEnhanced: this.serveSkillEnhanced,
    });
  }

  private evaluateServeContactGrade(): TimingGrade {
    const progress = computeServeTimingProgress(this.serveTossElapsed, this.serveTossIdealTime);
    const delta = Math.abs(progress - 0.5);
    if (delta <= 0.11) return 'PERFECT';
    if (delta <= 0.26) return 'GOOD';
    return 'NORMAL';
  }

  private executeServe(
    server: PlayerEntity,
    seatIndex: number,
    serveTypeOrJump: boolean | ServeType,
    aimX: number,
    timingOverride?: TimingGrade
  ): void {
    const serveType: ServeType =
      typeof serveTypeOrJump === 'boolean'
        ? serveTypeOrJump
          ? 'jump'
          : 'standing'
        : serveTypeOrJump;
    const isJumpLike = serveType === 'jump' || serveType === 'power' || serveType === 'float';
    const isSkillEnhanced =
      this.rallyPhase === 'serve_tossed'
        ? this.serveSkillEnhanced
        : consumeSkillForServe(server) !== null;
    const timingGrade: TimingGrade = timingOverride ?? 'GOOD';
    if (isJumpLike && server.grounded) {
      server.vy = computeServeJumpVelocity(server, serveType);
      server.grounded = false;
      if (this.rallyPhase !== 'serve_tossed') {
        this.ball.y = CONFIG.court.floorY - (serveType === 'float' ? 156 : 165);
      }
    } else if (this.rallyPhase !== 'serve_tossed') {
      this.ball.y = CONFIG.court.floorY - 108;
    }

    const sState = ensureCharState(server);
    if (
      !server.data.isHuman &&
      hasCharacteristic(server, 'serve_hold_charge') &&
      (serveType === 'jump' || serveType === 'power')
    ) {
      sState.flags.serveChargeCaptured = 0.8;
    }

    if (this.rallyPhase !== 'serve_tossed') {
      this.events.emit('onServeToss', {
        team: server.data.team,
        playerId: server.data.id,
        serveType,
        ballX: this.ball.x,
        ballY: this.ball.y,
        skillEnhanced: isSkillEnhanced,
      });
    }

    const launch = computeServeLaunch(
      server,
      this.ball,
      serveType,
      timingGrade,
      aimX,
      0,
      this.randomFn,
      isSkillEnhanced
    );
    sState.flags.serveChargeCaptured = 0;
    this.serveChargeRatio = 0;
    this.serveSkillEnhanced = false;
    this.ball.vx = launch.vx;
    this.ball.vy = launch.vy;
    this.ball.spin = launch.spin;
    this.ball.angularVelocity = launch.angularVelocity;
    this.ball.isFloatServe = launch.isFloatServe;
    this.ball.isServeBall = true;
    this.ball.isSkyballServe = Boolean(launch.isSkyballServe);
    this.ball.sweetSpotActive = false;
    this.ball.slidingPiercePower = launch.slidingPiercePower ?? 0;
    this.ball.shieldDamageMult = launch.shieldDamageMult ?? 1;
    this.ball.lastAttackerAttack = server.data.attributes.attack;
    this.ball.lastAttackType = null;
    this.ball.lastServeType = serveType;
    this.ball.inPlay = true;
    this.ball.active = true;
    this.ball.straightFlightActive = false;
    this.ball.straightFlightOrigTeam = null;
    this.ball.postPointBlastBounce = false;
    this.ball.lastTouchTeam = server.data.team;
    this.ball.lastTouchPlayerId = server.data.id;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;

    server.actionCooldown = 0.25;
    server.lockedPose =
      serveType === 'float'
        ? 'serve_float'
        : serveType === 'jump' || serveType === 'power'
          ? 'serve_jump'
          : 'serve_hit';
    server.animLockTimer = 0.28;
    this.rallyPhase = 'rally';

    this.pendingEvents.push({
      kind: 'serve',
      tick: this.tick,
      team: server.data.team,
      seatIndex,
      characterId: this.seats[seatIndex]?.characterId,
      x: Math.round(this.ball.x),
      y: Math.round(this.ball.y),
      outVx: this.ball.vx, outVy: this.ball.vy,
      skillEnhanced: isSkillEnhanced,
      isJumpServe: serveType === 'jump' || serveType === 'power',
      serveType,
      timingGrade,
    });
  }

  private handleScorePoint(
    pointWinner: TeamSide,
    nextRules: MatchRulesState,
    faultReason: MatchRulesState['lastFaultReason']
  ): void {
    const wasServeBall = Boolean(this.ball.isServeBall);
    const isAce =
      wasServeBall &&
      faultReason === 'FLOOR_HIT' &&
      pointWinner === this.ball.lastTouchTeam;
    this.rules = nextRules;
    this.ball.inPlay = false;
    this.ball.isServeBall = false;
    this.ball.isSkyballServe = false;
    this.rallyPhase = 'point_scored';
    this.phaseTimer = 1.15;

    recoverTeamShieldBetweenPoints(this.teamShield, pointWinner);

    this.events.emit('onPointScored', {
      pointWinner,
      reason: faultReason ?? 'FLOOR_HIT',
      isAce,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
      winner: this.rules.winner,
    });

    this.pendingEvents.push({
      kind: 'score',
      tick: this.tick,
      pointWinner,
      targetScore: this.rules.targetScore,
      servingTeam: this.rules.servingTeam,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
      faultReason,
    });

    if (this.rules.winner !== null) {
      this.pendingEvents.push({
        kind: 'match_end',
        tick: this.tick,
        winner: this.rules.winner,
        leftScore: this.rules.leftScore,
        rightScore: this.rules.rightScore,
      });
    }
  }

  /** Run the same contact rules on isolated entities. Never publish speculative events or points. */
  public static previewContact(
    seats: RoomSeatState[], snap: NetMatchSnapshot, seat: number, ball: BallEntity,
    local: PlayerEntity, aimX: number, aimY: number,
    intent: 'spike' | 'rcv' | 'slide' | 'block', feint: boolean,
    depth: 'short' | 'deep' | null, skill: boolean, handY?: number
  ) {
    if (snap.rallyPhase !== 'rally' && snap.rallyPhase !== 'serve_tossed') return null;
    if (snap.rallyPhase === 'serve_tossed' && snap.serverSeat !== seat) return null;

    const sim = new AuthoritativeVolleyballSim(snap.roomCode, seats, snap.targetScore, 'normal', () => 0.5);
    sim.ball = { ...ball };
    sim.rallyPhase = snap.rallyPhase;
    Object.assign(sim.rules, { touchTeam: snap.touchTeam, touchCount: snap.touchCount,
      servingTeam: snap.servingTeam, leftScore: snap.leftScore, rightScore: snap.rightScore });
    const shield = snap.teamShield;
    if (shield) Object.assign(sim.teamShield, {
      left: shield.left, right: shield.right, maxLeft: shield.maxLeft, maxRight: shield.maxRight,
      leftChanceBallActive: shield.leftChanceBall, rightChanceBallActive: shield.rightChanceBall,
      leftRallyBreakCount: shield.leftRallyBreakCount, rightRallyBreakCount: shield.rightRallyBreakCount,
    });
    for (const remote of snap.players) {
      const p = sim.players[remote.seatIndex];
      p.data.isHuman = remote.isHuman;
      if (remote.runtime) p.charState = structuredClone(remote.runtime);
      const src = remote.seatIndex === seat ? local : remote;
      Object.assign(p, { x: src.x, y: src.y, vx: src.vx, vy: src.vy, grounded: src.grounded,
        facing: src.facing, stamina: remote.stamina, skillCooldown: remote.skillCooldown,
        skillArmed: remote.skillArmed ?? false, skillActiveTimer: remote.skillActiveTimer ?? 0,
        actionCooldown: remote.actionCooldown ?? 0 });
    }
    const actor = sim.players[seat];
    actor.receiveStanceActive = local.receiveStanceActive;
    actor.pendingActionGrade = local.pendingActionGrade;
    actor.spikeVariant = local.spikeVariant;
    actor.pendingActionIntent = local.pendingActionIntent;
    if (skill) activatePlayerSkill(actor);
    if (snap.rallyPhase === 'serve_tossed') {
      const delta = Math.abs((snap.serveMeter ?? 0) - 0.5);
      sim.executeServe(actor, seat, snap.serveType ?? 'standing', aimX,
        delta <= 0.11 ? 'PERFECT' : delta <= 0.26 ? 'GOOD' : 'NORMAL');
    } else {
      sim.triggerPlayerAction(actor, seat, aimX, aimY, intent, feint, depth, true, handY);
    }
    if (!sim.pendingEvents.some(e => e.kind === 'hit' || e.kind === 'serve' || e.kind === 'block')) return null;
    return { ball: sim.ball, pose: actor.lockedPose };
  }

  private triggerPlayerAction(
    player: PlayerEntity,
    seatIndex: number,
    aimX: number,
    aimY: number,
    explicitIntent: 'spike' | 'rcv' | 'slide' | 'block' | null = null,
    isFeint: boolean = false,
    depthOverride: 'short' | 'deep' | null = null,
    swept = false, handY = player.y - 108
  ): boolean {
    if (player.actionCooldown > 0 || !this.ball.inPlay) return false;
    const dist = Math.hypot(this.ball.x - player.x, this.ball.y - (player.y - 68));
    const maxReach = player.grounded ? 114 : 132;
    const team = player.data.team;
    const nearNet = Math.abs(player.x - CONFIG.court.netX) <= 135;

    if (!swept && dist > maxReach) return false;

    const sameTeamTouchCount = this.rules.touchTeam === team ? this.rules.touchCount : 0;
    const incomingFromOpponent = this.ball.lastTouchTeam !== null && this.ball.lastTouchTeam !== team;

    // Only the local preview passes an already verified block contact here.
    // Live blocks are resolved exclusively by stepBallPhysics.
    if (explicitIntent === 'block') {
      if (!swept || player.grounded || !nearNet || !incomingFromOpponent) return false;
      player.blockAimX = aimX;
      player.blockAimY = aimY;
      const incomingSpeedPx = Math.hypot(this.ball.vx, this.ball.vy);
      const attackerAttack = this.ball.lastAttackerAttack ?? 75;
      const blockCharMods = getCharacteristicModifiers(player, { isBlocking: true });
      const unbreakableBlock = blockCharMods.unbreakableBlock;
      const blockRes = resolveBlockContact(player, this.ball, this.randomFn, {
        unbreakableBlock,
      });
      const incomingShieldDmgMult = this.ball.shieldDamageMult ?? 1;
      this.ball.vx = blockRes.vx;
      this.ball.vy = blockRes.vy;
      this.ball.spin = blockRes.spin;
      this.ball.isServeBall = false;
      this.ball.isSkyballServe = false;
      this.ball.sweetSpotActive = false;
      this.ball.shieldDamageMult = 1;
      this.ball.lastTouchTeam = team;
      this.ball.lastTouchPlayerId = player.data.id;
      this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
      const outcome = registerBallTouch(this.rules, team, true);
      this.rules = outcome.state;
      this.events.emit('onTouchRegistered', {
        team,
        playerId: player.data.id,
        touchCount: this.rules.touchCount,
        isBlock: true,
        fault: outcome.fault,
      });
      player.actionCooldown = 0.26;
      player.lockedPose = 'block';
      player.animLockTimer = blockRes.outcome === 'block_break' ? 0.34 : 0.26;
      let blockShieldDamage = 0;
      if (blockRes.outcome === 'block_break') {
        const dmgRes = applyBlockBreakShieldDamage(
          this.teamShield,
          player,
          incomingSpeedPx,
          attackerAttack,
          incomingShieldDmgMult
        );
        blockShieldDamage = dmgRes.shieldDamage;
        player.vx = blockRes.blockerKnockbackVx ?? -player.facing * 240;
      }
      consumeActionStamina(player, 'block');
      this.events.emit('onBlockContact', {
        team,
        playerId: player.data.id,
        outcome: blockRes.outcome,
        quality: blockRes.quality,
        timingBias: blockRes.timingBias ?? 'perfect',
        incomingSpeedPx,
        outgoingSpeedPx: Math.hypot(this.ball.vx, this.ball.vy),
        shieldDamage: blockShieldDamage,
        isBlockBreak: blockRes.outcome === 'block_break',
        ballX: this.ball.x,
        ballY: this.ball.y,
      });
      this.pendingEvents.push({
        kind: 'block',
        tick: this.tick,
        team,
        seatIndex,
        x: Math.round(this.ball.x),
        y: Math.round(this.ball.y),
        outVx: this.ball.vx, outVy: this.ball.vy,
        skillEnhanced: player.skillActiveTimer > 0 || player.skillArmed || !!player.charState?.rallyActive,
        blockBreak: blockRes.outcome === 'block_break',
      });
      return true;
    }

    // 2. Register normal touch (1..3 touches; 4th touch faults!)
    const touchOutcome = registerBallTouch(this.rules, team, false);
    this.rules = touchOutcome.state;
    this.events.emit('onTouchRegistered', {
      team,
      playerId: player.data.id,
      touchCount: this.rules.touchCount,
      isBlock: false,
      fault: touchOutcome.fault,
    });
    if (touchOutcome.pointWinner !== null) {
      this.handleScorePoint(touchOutcome.pointWinner, touchOutcome.state, touchOutcome.fault);
      return true;
    }

    const setterX = this.ai.getOptimalSetterX(team);
    let actionKind: 'receive' | 'set' | 'spike' | 'dive' = 'receive';
    let perfect = false;
    let shieldBroken = false;
    let chanceBall = false;

    if (explicitIntent === 'spike' || (!swept && !player.grounded && this.ball.y <= CONFIG.court.floorY - 115)) {
      // Airborne Spike / Separated Feint / Setter Dump (Touch 2 near net)
      actionKind = 'spike';
      const timingEval = evaluateSpikeTimingWithBias(player.vy, this.ball.y, player.y - 108);
      const usedSweetSpot = Boolean(this.ball.sweetSpotActive) && this.ball.lastTouchTeam === team;
      const timing: TimingGrade = usedSweetSpot ? 'PERFECT' : swept
        ? evaluateSpikeTiming(player.vy, this.ball.y, handY, getCharacterGameplayModifiers(player, this.players).timingWindowMult)
        : timingEval.grade;
      perfect = timing === 'PERFECT';
      consumeArmedSkill(player, 'spike');
      const isChanceBallCounter = consumeChanceBallBonus(this.teamShield, team);

      const isHumanSetterDump = player.data.isHuman && sameTeamTouchCount === 1 && nearNet;
      let spikeVariant: SpikeVariant | null = null;
      if (player.data.isHuman) {
        const plan = isHumanSetterDump
          ? { variant: 'tip_drop' as SpikeVariant }
          : resolveHumanSpikePlan(player, this.ball, aimX, {
              isFeint,
              depthOverride,
            });
        spikeVariant = player.spikeVariant ?? plan.variant;
      }

      const resolvedDepthBand =
        player.data.isHuman && spikeVariant !== 'tip_drop'
          ? resolveSpikeDepthBand(player, this.ball, aimX, depthOverride)
          : undefined;
      const launch = spikeVariant
        ? computeSpikeVariantLaunch(player, this.ball, spikeVariant, timing, {
            powerScale: usedSweetSpot ? 1.15 : 1.0,
            isChanceBallCounter,
            aimX,
            depthOverride,
            depthBand: resolvedDepthBand,
            randomFn: this.randomFn,
          })
        : computeAttackLaunch(
            player,
            this.ball,
            player.aiPlannedAttack || 'open',
            timing,
            aimX,
            aimY,
            usedSweetSpot ? 1.15 : 1.0,
            this.randomFn,
            isChanceBallCounter
          );
      player.spikeDepthOverride = null;
      player.pendingIsFeint = false;
      this.ball.vx = launch.vx;
      this.ball.vy = launch.vy;
      this.ball.spin = launch.spin;
      this.ball.angularVelocity = launch.angularVelocity;
      this.ball.isFloatServe = false;
      this.ball.isServeBall = false;
      this.ball.isSkyballServe = false;
      this.ball.sweetSpotActive = false;
      const isStraightPowerSpike =
        CONFIG.powerSpikeStraight &&
        launch.attackType !== 'tip' &&
        spikeVariant !== 'tip_drop' &&
        !launch.isTopspinFeint &&
        (this.ball.y <= CONFIG.court.netTopY + 12 || this.ball.vy <= 0) &&
        (launch.isSpecial ||
          Boolean(this.ball.isThunderSpike) ||
          spikeVariant === 'power_down' ||
          launch.speed >= CONFIG.juice.floorSlam.normalMaxSpeed);
      this.ball.straightFlightActive = isStraightPowerSpike;
      this.ball.straightFlightOrigTeam = isStraightPowerSpike ? team : null;
      this.ball.postPointBlastBounce = false;
      this.ball.lastAttackerAttack = player.data.attributes.attack;
      this.ball.slidingPiercePower = launch.slidingPiercePower ?? (launch.isSpecial ? 0.55 : 0);
      this.ball.shieldDamageMult = launch.shieldDamageMult ?? 1;
      player.teamTempoBuffTimer = 0;
      player.lockedPose = spikeVariant === 'tip_drop' ? 'spike_tip' : 'spike_swing';
      player.animLockTimer = 0.24;
      consumeActionStamina(player, 'spike');
      this.events.emit('onSpikeContact', {
        team,
        playerId: player.data.id,
        attackType: launch.attackType,
        spikeVariant,
        grade: timing,
        timingBias: timingEval.timingBias,
        contactHeightMeters: computeContactHeightMeters(this.ball.y),
        speedPx: Math.hypot(this.ball.vx, this.ball.vy),
        spin: this.ball.spin,
        slidingPiercePower: this.ball.slidingPiercePower,
        isThunderSpike: Boolean(this.ball.isThunderSpike),
        isChanceBallCounter,
        ballX: this.ball.x,
        ballY: this.ball.y,
      });
    } else if (
      explicitIntent === 'slide' ||
      (explicitIntent === null && this.ball.y > CONFIG.court.floorY - 62 && dist > 68)
    ) {
      // Emergency Dive / Slide Save — never drains Team Guard Shield, reacts to slidingPiercePower
      actionKind = 'dive';
      const incomingSpeedPx = Math.hypot(this.ball.vx, this.ball.vy);
      const piercePower = incomingFromOpponent ? (this.ball.slidingPiercePower ?? 0) : 0;
      const pierceRes = computeDiveSlidingPierce('GOOD', piercePower);
      const launch = computeDiveSaveLaunch(
        player,
        this.ball,
        setterX,
        pierceRes.effectiveGrade,
        aimX,
        this.randomFn
      );
      this.ball.vx = launch.vx;
      this.ball.vy = launch.vy;
      this.ball.spin = launch.spin;
      this.ball.isFloatServe = false;
      this.ball.isServeBall = false;
      this.ball.sweetSpotActive = false;
      this.ball.straightFlightActive = false;
      this.ball.straightFlightOrigTeam = null;
      this.ball.postPointBlastBounce = false;
      this.ball.slidingPiercePower = 0;
      this.ball.shieldDamageMult = 1;
      this.ball.lastAttackerAttack = 0;
      player.lockedPose = 'dive';
      player.animLockTimer = 0.34;
      if (!swept) consumeActionStamina(player, 'dive');
      this.events.emit('onDiveSave', {
        team,
        playerId: player.data.id,
        grade: pierceRes.effectiveGrade,
        incomingSpeedPx,
        slidingPiercePower: piercePower,
        degraded: pierceRes.degraded,
        ballX: this.ball.x,
        ballY: this.ball.y,
      });
      this.ball.isSkyballServe = false;
    } else if (swept ? player.pendingActionIntent === 'set' :
      sameTeamTouchCount === 1 || (sameTeamTouchCount === 2 && player.data.role === 'S')) {
      // Touch 2 Set (or Touch 3 freeball set over net)
      actionKind = 'set';
      const isThirdTouch = sameTeamTouchCount >= 2;
      consumeArmedSkill(player, 'set');
      const mbMate = this.players.find(
        (m) => m.data.team === team && m.data.id !== player.data.id && m.data.role === 'MB'
      );
      const humanSetStyle: SetStyle =
        aimX > 0.25
          ? mbMate && Math.abs(mbMate.x - CONFIG.court.netX) <= 185
            ? 'quick'
            : 'fast'
          : aimX < -0.25
            ? 'pipe'
            : 'open';
      const launch = computeSetLaunch(
        player,
        this.ball,
        player.data.isHuman ? humanSetStyle : player.aiPlannedSet || 'open',
        isThirdTouch,
        null,
        aimX,
        aimY
      );
      const setCharMods = getCharacteristicModifiers(player, {
        isQuickSet: launch.setStyle === 'quick' || launch.setStyle === 'fast',
        isThirdTouch,
      });
      this.ball.vx = launch.vx;
      this.ball.vy = launch.vy;
      this.ball.spin = launch.spin;
      this.ball.isFloatServe = false;
      this.ball.isServeBall = false;
      this.ball.isSkyballServe = false;
      this.ball.sweetSpotActive = !isThirdTouch && Boolean(setCharMods.enableSweetSpot);
      this.ball.slidingPiercePower = 0;
      this.ball.shieldDamageMult = 1;
      this.ball.lastAttackerAttack = 0;
      if (setCharMods.teamTempoOnSet) {
        const buffDur =
          setCharMods.teamTempoBuffDurationSec > 0
            ? setCharMods.teamTempoBuffDurationSec
            : CONFIG.skills.blueTempoBuffDuration;
        for (const mate of this.players) {
          if (mate.data.team === team && mate.data.id !== player.data.id) {
            mate.teamTempoBuffTimer = Math.max(mate.teamTempoBuffTimer, buffDur);
            ensureCharState(mate).flags.tempoStaminaMult = setCharMods.teammateSpikeStaminaMult;
          }
        }
      }
      player.lockedPose = 'set';
      player.animLockTimer = 0.24;
      consumeActionStamina(player, 'set');
    } else if (sameTeamTouchCount >= 2) {
      // Grounded 3rd touch -> standing attack / freeball over net
      actionKind = 'spike';
      const isChanceBallCounter = consumeChanceBallBonus(this.teamShield, team);
      const launch = computeAttackLaunch(
        player,
        this.ball,
        'roll',
        'GOOD',
        aimX,
        aimY,
        0.88,
        this.randomFn,
        isChanceBallCounter
      );
      this.ball.vx = launch.vx;
      this.ball.vy = launch.vy;
      this.ball.spin = launch.spin;
      this.ball.isFloatServe = false;
      this.ball.isServeBall = false;
      this.ball.isSkyballServe = false;
      this.ball.sweetSpotActive = false;
      this.ball.lastAttackerAttack = player.data.attributes.attack;
      this.ball.slidingPiercePower = 0;
      this.ball.shieldDamageMult = launch.shieldDamageMult ?? 1;
      player.lockedPose = 'spike_swing';
      player.animLockTimer = 0.22;
      consumeActionStamina(player, 'spike');
      this.events.emit('onSpikeContact', {
        team,
        playerId: player.data.id,
        attackType: 'roll',
        spikeVariant: null,
        grade: 'GOOD',
        timingBias: 'perfect',
        contactHeightMeters: computeContactHeightMeters(this.ball.y),
        speedPx: Math.hypot(this.ball.vx, this.ball.vy),
        spin: this.ball.spin,
        slidingPiercePower: 0,
        isThunderSpike: false,
        isChanceBallCounter,
        ballX: this.ball.x,
        ballY: this.ball.y,
      });
    } else {
      // Touch 1 Receive — applies Team Guard Shield damage / Shield Break / Chance Ball
      actionKind = 'receive';
      const incomingSpeedPx = Math.hypot(this.ball.vx, this.ball.vy);
      const grade: TimingGrade = player.receiveStanceActive && player.pendingActionGrade
        ? player.pendingActionGrade : dist < 44 ? 'PERFECT' : 'GOOD';
      const shieldOutcome = incomingFromOpponent
        ? applyReceiveToTeamShield(
            this.teamShield,
            player,
            incomingSpeedPx,
            this.ball.lastAttackerAttack ?? 75,
            grade,
            this.randomFn,
            this.ball.shieldDamageMult ?? 1
          )
        : {
            shieldDamage: 0,
            shieldRemaining: team === 'left' ? this.teamShield.left : this.teamShield.right,
            maxShield: team === 'left' ? this.teamShield.maxLeft : this.teamShield.maxRight,
            shieldBroken: false,
            shieldBreakLevel: 0 as 0 | 1 | 2 | 3,
            breakTriggerCounted: false,
            isChanceBall: false,
            effectiveGrade: grade,
          };
      shieldBroken = shieldOutcome.shieldBroken;
      chanceBall = shieldOutcome.isChanceBall;
      const effectiveGrade = shieldOutcome.effectiveGrade;
      perfect = effectiveGrade === 'PERFECT';
      const launch = computeReceiveLaunch(
        player,
        this.ball,
        setterX,
        effectiveGrade,
        aimX,
        this.randomFn,
        {
          isShieldBreak: shieldBroken,
          shieldBreakLevel: shieldOutcome.shieldBreakLevel,
          isChanceBall: chanceBall,
        }
      );
      this.ball.vx = launch.vx;
      this.ball.vy = launch.vy;
      this.ball.spin = launch.spin;
      this.ball.isFloatServe = false;
      this.ball.isServeBall = false;
      this.ball.sweetSpotActive = false;
      this.ball.slidingPiercePower = 0;
      this.ball.shieldDamageMult = 1;
      this.ball.lastAttackerAttack = 0;
      const breakTierCfg = shieldBroken
        ? shieldOutcome.shieldBreakLevel <= 1
          ? CONFIG.teamShield.breakTiers.tier1
          : shieldOutcome.shieldBreakLevel === 2
            ? CONFIG.teamShield.breakTiers.tier2
            : CONFIG.teamShield.breakTiers.tier3
        : null;
      player.lockedPose = shieldBroken ? 'stagger' : 'receive';
      player.animLockTimer = breakTierCfg ? breakTierCfg.staggerSec : 0.24;
      if (shieldBroken && breakTierCfg) {
        const recoilDir: 1 | -1 = player.data.team === 'left' ? -1 : 1;
        player.staggerTimer = breakTierCfg.staggerSec;
        player.vx = recoilDir * breakTierCfg.knockbackVx;
        player.actionCooldown = Math.max(player.actionCooldown, breakTierCfg.staggerSec);
      }
      consumeActionStamina(player, 'receive');
      this.events.emit('onReceiveContact', {
        team,
        playerId: player.data.id,
        grade: effectiveGrade,
        timingBias: 'perfect',
        incomingSpeedPx,
        shieldDamage: shieldOutcome.shieldDamage,
        shieldRemaining: shieldOutcome.shieldRemaining,
        shieldBroken,
        shieldBreakLevel: shieldOutcome.shieldBreakLevel,
        isChanceBall: chanceBall,
        isHeavyDig: launch.isHeavyDig,
        ballX: this.ball.x,
        ballY: this.ball.y,
      });
      this.ball.isSkyballServe = false;
    }

    this.ball.lastTouchTeam = team;
    this.ball.lastTouchPlayerId = player.data.id;
    this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
    player.actionCooldown = Math.max(player.actionCooldown, 0.24);

    if (actionKind === 'spike') {
      const pred = predictBallTrajectory(this.ball);
      const isTip = isFeint || player.lockedPose === 'spike_tip';
      const category: 'tip' | 'mid' | 'deep' = isTip
        ? 'tip'
        : Math.abs(pred.landX - CONFIG.court.netX) > 250
          ? 'deep'
          : 'mid';
      const direction: 'short' | 'cross' | 'line' = isTip
        ? 'short'
        : Math.abs(pred.landX - CONFIG.court.netX) > 220
          ? 'line'
          : 'cross';
      this.ai.recordExecutedAttack(team, { category, direction, landX: pred.landX });
    }

    this.pendingEvents.push({
      kind: 'hit',
      tick: this.tick,
      team,
      seatIndex,
      characterId: this.seats[seatIndex]?.characterId,
      skillEnhanced: player.skillActiveTimer > 0 || player.skillArmed || !!player.charState?.rallyActive,
      action: actionKind,
      x: Math.round(this.ball.x),
      y: Math.round(this.ball.y),
      outVx: Math.round(this.ball.vx),
      outVy: Math.round(this.ball.vy),
      speedPx: Math.round(Math.hypot(this.ball.vx, this.ball.vy)),
      perfect,
      shieldBroken,
      chanceBall,
    });
    return true;
  }

  /**
   * Advances the authoritative simulation by one fixed timestep (1/60s).
   */
  public step(dt: number = CONFIG.canvas.fixedDt): void {
    if (this.rules.winner !== null) return;
    this.tick += 1;
    for (const [id, input] of this.inputsByClient) this.lastProcessedSeqByClient[id] = input.latest.seq;
    tickTeamShieldTimers(this.teamShield, dt);

    // 1. Point celebration timer -> reset next rally
    if (this.rallyPhase === 'point_scored') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.setupServePositions();
      }
      return;
    }

    // 2. Serve ready state
    if (this.rallyPhase === 'serve_ready') {
      this.serveWaitTimer += dt;
      const server = this.getServerPlayer();
      const seatIndex = this.players.indexOf(server);
      const seat = this.seats[seatIndex];
      const isHumanControlled = seat && !seat.isAi && seat.connected && seat.clientId !== null;

      this.ball.x = server.x + server.facing * 20;
      this.ball.y = CONFIG.court.floorY - 94;
      this.ball.vx = 0;
      this.ball.vy = 0;

      if (isHumanControlled && seat.clientId) {
        const rt = this.inputsByClient.get(seat.clientId);
        const inp = rt?.latest ?? createNeutralInput();
        const spikeHeld = Boolean(inp.spike);
        const rcvHeld = Boolean(inp.rcv);
        const blockHeld = Boolean(inp.block);
        const feintHeld = Boolean(inp.feint);
        const spikePressed = Boolean(rt && ((spikeHeld && !rt.prevSpike) || rt.pendingSpike));
        const rcvPressed = Boolean(rt && ((rcvHeld && !rt.prevRcv) || rt.pendingRcv));
        const rcvJustReleased = Boolean(rt && !rcvHeld && (rt.prevRcv || rt.pendingRcv));
        const rcvHoldSec = rcvHeld ? (rt?.rcvHoldSec ?? 0) + dt : rt?.rcvHoldSec ?? 0;
        const actionPressed = Boolean(rt && ((inp.action && !rt.prevAction) || rt.pendingAction));
        const jumpPressed = Boolean(rt && ((inp.jump && !rt.prevJump) || rt.pendingJump));
        const skillPressed = Boolean(rt && ((inp.skill && !rt.prevSkill) || rt.pendingSkill));

        this.serveChargeRatio = rcvHeld ? Math.min(1, rcvHoldSec / 0.9) : 0;

        if (skillPressed && canActivateSkill(server) && activatePlayerSkill(server)) {
          this.pendingEvents.push({
            kind: 'skill',
            tick: this.tick,
            team: server.data.team,
            seatIndex,
            characterId: seat.characterId,
            x: server.x, y: server.y - 65,
            skillName: server.data.skill.name,
          });
        }

        const hasExplicitServeInput =
          spikeHeld ||
          spikePressed ||
          rcvHeld ||
          rcvPressed ||
          Boolean(rt?.prevRcv) ||
          Boolean(rt?.prevSpike) ||
          blockHeld ||
          feintHeld;

        if (hasExplicitServeInput) {
          if (rcvHeld && rcvHoldSec >= 0.9) {
            ensureCharState(server).flags.serveChargeCaptured = 1;
            this.startServeToss(server, 'power');
            if (rt) rt.rcvHoldSec = 0;
          } else if (rcvJustReleased) {
            if ((rt?.rcvHoldSec ?? 0) >= 0.18) {
              ensureCharState(server).flags.serveChargeCaptured = Math.min(
                1,
                (rt?.rcvHoldSec ?? 0) / 0.9
              );
              this.startServeToss(server, 'power');
            } else {
              this.startServeToss(server, 'standing');
            }
          } else if (spikePressed) {
            const useFloat =
              blockHeld ||
              hasCharacteristic(server, 'hybrid_floater_serve') ||
              !hasCharacteristic(server, 'serve_hold_charge');
            this.startServeToss(server, useFloat ? 'float' : 'jump');
          }
        } else if (actionPressed || jumpPressed || this.serveWaitTimer >= 4.5) {
          this.startServeToss(server, jumpPressed ? 'jump' : 'standing');
        }

        if (rt) {
          rt.prevJump = inp.jump;
          rt.prevAction = inp.action;
          rt.prevSkill = inp.skill;
          rt.prevSpike = spikeHeld;
          rt.prevRcv = rcvHeld;
          rt.prevSlide = Boolean(inp.slide);
          rt.prevBlock = blockHeld;
          rt.prevFeint = feintHeld;
          rt.pendingJump = false;
          rt.pendingAction = false;
          rt.pendingSkill = false;
          rt.pendingSpike = false;
          rt.pendingRcv = false;
          rt.pendingSlide = false;
          rt.pendingBlock = false;
          rt.pendingFeint = false;
          rt.rcvHoldSec = rcvHeld ? rcvHoldSec : 0;
          rt.jumpHoldSec = 0;
        }
      } else if (this.serveWaitTimer >= 0.65) {
        const aiServeType = this.ai.chooseAIServeType(server, this.difficulty, this.randomFn, this.rules);
        this.startServeToss(server, aiServeType);
      }

      this.characteristics.tickCharacteristics(dt, false);
      for (const p of this.players) {
        tickCharacterTimersAndStamina(p, dt, false);
        updatePlayerRig(p, dt);
      }
      return;
    }

    // 2b. Serve tossed state (authentic ball toss, run-up, jump, and timed serve contact)
    if (this.rallyPhase === 'serve_tossed') {
      this.serveTossElapsed += dt;
      const server = this.getServerPlayer();
      const seatIndex = this.players.indexOf(server);
      const seat = this.seats[seatIndex];
      const isHumanControlled = seat && !seat.isAi && seat.connected && seat.clientId !== null;
      const isJumpStyle =
        this.activeServeType === 'jump' ||
        this.activeServeType === 'power' ||
        this.activeServeType === 'float';

      server.prevX = server.x;
      server.prevY = server.y;
      if (server.animLockTimer > 0) {
        server.animLockTimer = Math.max(0, server.animLockTimer - dt);
        if (server.animLockTimer <= 0) server.lockedPose = null;
      }

      const stepRes = stepBallPhysics(this.ball, dt, this.players, {
        enableHitContacts: false,
      });

      if (isHumanControlled && seat.clientId) {
        const rt = this.inputsByClient.get(seat.clientId);
        const inp = rt?.latest ?? createNeutralInput();
        const digitalDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        const moveInput = Math.abs(inp.axisX) > 0.08 ? inp.axisX : digitalDir;
        const aimX = moveInput;
        const spikeHeld = Boolean(inp.spike);
        const rcvHeld = Boolean(inp.rcv);
        const jumpHeld = Boolean(inp.jump);
        const blockHeld = Boolean(inp.block);
        const spikePressed = Boolean(rt && ((spikeHeld && !rt.prevSpike) || rt.pendingSpike));
        const rcvPressed = Boolean(rt && ((rcvHeld && !rt.prevRcv) || rt.pendingRcv));
        const jumpPressed = Boolean(rt && ((jumpHeld && !rt.prevJump) || rt.pendingJump));
        const actionPressed = Boolean(rt && ((inp.action && !rt.prevAction) || rt.pendingAction));

        stepServeMovement(server, moveInput, dt, server.grounded ? 'approach' : 'air_jump');

        // Jump during toss
        if (
          isJumpStyle &&
          server.grounded &&
          this.serveTossElapsed > 0.06 &&
          (jumpPressed || (spikePressed && server.grounded && !inp.separateJump))
        ) {
          server.vy = computeServeJumpVelocity(server, this.activeServeType);
          server.grounded = false;
        }

        // Contact during toss
        const wantsStrike =
          this.serveTossElapsed > 0.1 &&
          (spikePressed || rcvPressed || actionPressed || (jumpPressed && !server.grounded));
        if (wantsStrike && (!isJumpStyle || !server.grounded || this.serveTossElapsed >= this.serveTossIdealTime * 0.85)) {
          const grade = this.evaluateServeContactGrade();
          this.executeServe(server, seatIndex, this.activeServeType, aimX, grade);
        }

        if (rt) {
          rt.prevJump = jumpHeld;
          rt.prevAction = inp.action;
          rt.prevSkill = inp.skill;
          rt.prevSpike = spikeHeld;
          rt.prevRcv = rcvHeld;
          rt.prevSlide = Boolean(inp.slide);
          rt.prevBlock = blockHeld;
          rt.prevFeint = Boolean(inp.feint);
          rt.pendingJump = false;
          rt.pendingAction = false;
          rt.pendingSkill = false;
          rt.pendingSpike = false;
          rt.pendingRcv = false;
          rt.pendingSlide = false;
          rt.pendingBlock = false;
          rt.pendingFeint = false;
        }
      } else {
        // AI serve toss takeoff & timed contact
        const takeoffDelay = Math.max(0.12, this.serveTossIdealTime - 0.36);
        if (isJumpStyle && server.grounded && this.serveTossElapsed >= takeoffDelay) {
          server.vy = computeServeJumpVelocity(server, this.activeServeType);
          server.grounded = false;
        }
        if (this.serveTossElapsed >= this.serveTossIdealTime - 0.05) {
          const aiServeAimX = this.ai.chooseAIServeAimX(
            server,
            this.players,
            this.difficulty,
            this.rules,
            this.randomFn
          );
          const aiGrade = this.evaluateServeContactGrade();
          this.executeServe(server, seatIndex, this.activeServeType, aiServeAimX, aiGrade);
        }
      }

      if (!server.grounded) {
        server.vy += computeEffectiveAirGravity(server, true) * dt;
        server.y += server.vy * dt;
        if (server.y >= CONFIG.court.floorY) {
          server.y = CONFIG.court.floorY;
          server.vy = 0;
          server.grounded = true;
        }
      }

      if (
        this.rallyPhase === 'serve_tossed' &&
        (stepRes.hitFloor || this.ball.y >= CONFIG.court.floorY - 30 || this.serveTossElapsed > this.serveTossMaxTimeout)
      ) {
        const oppTeam: TeamSide = server.data.team === 'left' ? 'right' : 'left';
        const nextRules = awardPoint(this.rules, oppTeam, 'FLOOR_HIT');
        this.handleScorePoint(oppTeam, nextRules, 'FLOOR_HIT');
      }

      this.characteristics.tickCharacteristics(dt, false);
      for (const p of this.players) {
        tickCharacterTimersAndStamina(p, dt, false);
        updatePlayerRig(p, dt);
      }
      return;
    }

    // 3. Active rally: AI assignments + human/AI movement & actions
    this.characteristics.tickCharacteristics(dt, true);
    const prediction = predictBallTrajectory(this.ball);
    this.ai.assignTeamResponders(this.players, this.ball, prediction, this.rules, this.difficulty, dt);

    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[i];
      const seat = this.seats[i];
      p.prevX = p.x;
      p.prevY = p.y;
      tickCharacterTimersAndStamina(p, dt, true);

      if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
      if (p.jumpBufferTimer > 0) p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
      if (p.coyoteTimer > 0) p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      if ((p.spikeBufferTimer ?? 0) > 0) {
        p.spikeBufferTimer = Math.max(0, (p.spikeBufferTimer ?? 0) - dt);
      }
      if ((p.staggerTimer ?? 0) > 0) {
        p.staggerTimer = Math.max(0, (p.staggerTimer ?? 0) - dt);
      }
      if (p.animLockTimer > 0) {
        p.animLockTimer = Math.max(0, p.animLockTimer - dt);
        if (p.animLockTimer <= 0) p.lockedPose = null;
      }
      const mods = getCharacterGameplayModifiers(p, this.players);
      advanceAction(p, dt, mods.animSpeedMult);
      const isHumanControlled = seat && !seat.isAi && seat.connected && seat.clientId !== null;
      const isStaggered = (p.staggerTimer ?? 0) > 0;
      let moveInput = 0;
      let wantsJump = false;
      let wantsAction = false;
      let explicitActionIntent: 'spike' | 'rcv' | 'slide' | 'block' | null = null;
      let wantsSkill = false;
      let aimX = 0;
      let aimY = 0;
      let wantsAirFeint = false;
      let airDepthOverride: 'short' | 'deep' | null = null;
      let useExplicitChannels = false;

      if (!isStaggered && isHumanControlled && seat.clientId) {
        const rt = this.inputsByClient.get(seat.clientId);
        const inp = rt?.latest ?? createNeutralInput();
        const digitalDir = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
        moveInput = Math.abs(inp.axisX) > 0.08 ? inp.axisX : digitalDir;
        aimX = moveInput;
        aimY = inp.axisY;

        const separateJumpMode = Boolean(inp.separateJump);
        const jumpHeld = Boolean(inp.jump);
        const spikeHeld = Boolean(inp.spike);
        const rcvHeld = Boolean(inp.rcv);
        const slideHeld = Boolean(inp.slide);
        const blockHeld = Boolean(inp.block);
        const feintHeld = Boolean(inp.feint);
        useExplicitChannels =
          separateJumpMode ||
          spikeHeld ||
          rcvHeld ||
          slideHeld ||
          blockHeld ||
          feintHeld ||
          Boolean(rt?.prevSpike || rt?.prevRcv || rt?.prevSlide || rt?.prevBlock || rt?.prevFeint) ||
          inp.depthOverride !== undefined;

        const spikeJustPressed = Boolean(rt && ((spikeHeld && !rt.prevSpike) || rt.pendingSpike));
        const spikeJustReleased = Boolean(rt && !spikeHeld && rt.prevSpike);
        const rcvJustPressed = Boolean(rt && ((rcvHeld && !rt.prevRcv) || rt.pendingRcv));
        const rcvJustReleased = Boolean(rt && !rcvHeld && rt.prevRcv);
        const slideJustPressed = Boolean(rt && ((slideHeld && !rt.prevSlide) || rt.pendingSlide));
        const blockJustPressed = Boolean(rt && ((blockHeld && !rt.prevBlock) || rt.pendingBlock));
        const blockJustReleased = Boolean(rt && !blockHeld && rt.prevBlock);
        const feintJustPressed = Boolean(rt && ((feintHeld && !rt.prevFeint) || rt.pendingFeint));

        const jumpJustPressed = Boolean(rt && ((jumpHeld && !rt.prevJump) || rt.pendingJump));
        const jumpJustReleased = Boolean(rt && !jumpHeld && rt.prevJump);
        const legacyJumpJustPressed = jumpJustPressed;
        const legacyActionJustPressed = Boolean(
          rt && ((inp.action && !rt.prevAction) || rt.pendingAction)
        );
        const legacyActionJustReleased = Boolean(rt && !inp.action && rt.prevAction);
        wantsSkill = Boolean(rt && ((inp.skill && !rt.prevSkill) || rt.pendingSkill));

        const jumpHoldDuration = jumpHeld
          ? (rt?.jumpHoldSec ?? 0) + dt
          : rt?.jumpHoldSec ?? 0;
        const spikeHoldDuration = spikeHeld
          ? (rt?.spikeHoldSec ?? 0) + dt
          : rt?.spikeHoldSec ?? 0;
        const rcvHoldDuration = rcvHeld
          ? (rt?.rcvHoldSec ?? 0) + dt
          : rt?.rcvHoldSec ?? 0;
        const blockHoldDuration = blockHeld
          ? (rt?.blockHoldSec ?? 0) + dt
          : rt?.blockHoldSec ?? 0;
        const holdDuration = inp.action
          ? (rt?.actionHoldSec ?? 0) + dt
          : rt?.actionHoldSec ?? 0;

        holdReceive(p, this.ball, this.rules.touchTeam === p.data.team ? this.rules.touchCount : 0,
          rcvHeld && !slideJustPressed, aimX, dt);
        const charOutcome = this.characteristics.handleCharacteristicInput(
          p,
          {
            left: inp.left || inp.axisX < -0.25,
            right: inp.right || inp.axisX > 0.25,
            up: inp.axisY < -0.25,
            down: inp.axisY > 0.25,
            jumpHeld: jumpHeld || (!separateJumpMode && spikeHeld),
            jumpJustPressed: separateJumpMode
              ? jumpJustPressed
              : (spikeJustPressed || jumpJustPressed),
            jumpJustReleased,
            jumpHoldDuration,
            separateJumpMode,
            actionHeld: useExplicitChannels ? spikeHeld || rcvHeld : inp.action,
            actionJustPressed: useExplicitChannels
              ? spikeJustPressed || rcvJustPressed
              : legacyActionJustPressed,
            actionHoldDuration: useExplicitChannels
              ? Math.max(spikeHoldDuration, rcvHoldDuration)
              : holdDuration,
            actionJustReleased: useExplicitChannels
              ? spikeJustReleased || rcvJustReleased
              : legacyActionJustReleased,
            spikeHeld,
            spikeJustPressed,
            spikeHoldDuration,
            spikeJustReleased,
            rcvHeld,
            rcvJustPressed,
            rcvHoldDuration,
            rcvJustReleased,
            blockHeld,
            blockJustPressed,
            blockHoldDuration,
            blockJustReleased,
            skillJustPressed: wantsSkill,
          },
          dt
        );

        const cState = ensureCharState(p);
        const hasGustOrEnergize =
          hasCharacteristic(p, 'gust_approach') || hasCharacteristic(p, 'energize_approach');
        if (hasGustOrEnergize && p.grounded && (cState.charging || cState.flags.gustDashing === true)) {
          if (Math.abs(moveInput) < 0.1) {
            if (hasCharacteristic(p, 'gust_approach') && prediction.valid && prediction.landingSide === p.data.team) {
              const dx = prediction.landX - p.x;
              moveInput = Math.abs(dx) > 14 ? (dx > 0 ? 1 : -1) : p.facing;
            } else {
              moveInput = p.facing;
            }
          }
        }

        const nearNet = Math.abs(p.x - CONFIG.court.netX) <= 135;
        if (useExplicitChannels) {
          if (p.grounded) {
            const chargeHeld = jumpHeld || (!separateJumpMode && spikeHeld);
            const press = jumpJustPressed || (!separateJumpMode && spikeJustPressed);
            const release = jumpJustReleased || (!separateJumpMode && spikeJustReleased);
            if (hasGustOrEnergize) {
              p.jumpChargeActive = cState.charging;
              p.jumpChargeRatio = cState.maxGauge > 0 ? Math.min(1, cState.gauge / cState.maxGauge) : 0;
              wantsJump = !!charOutcome.requestJump || release || (press && !chargeHeld);
            } else {
              wantsJump = stepUniversalJumpCharge(p, {
                chargeHeld: chargeHeld && !p.receiveStanceActive,
                chargeJustPressed: press && !p.receiveStanceActive, chargeJustReleased: release, dt,
              }).shouldLaunch;
            }
            if ((charOutcome.releasedBlockJumpMult ?? 0) > 1 || (blockJustPressed && nearNet && !hasCharacteristic(p, 'block_hold_charge'))) {
              wantsJump = true;
              explicitActionIntent = 'block';
              wantsAction = true;
            }
            if (slideJustPressed) {
              explicitActionIntent = 'slide';
              wantsAction = true;
            } else if (rcvJustPressed) {
              explicitActionIntent = 'rcv';
              wantsAction = true;
            }
          } else {
            // Airborne explicit dual controls
            if (blockJustPressed && nearNet) {
              explicitActionIntent = 'block';
              wantsAction = true;
            } else {
              const hasMidairHold = hasCharacteristic(p, 'midair_hold_charge');
              const airFeint =
                Boolean(feintJustPressed || rcvJustPressed) || Boolean(charOutcome.releasedMidairFeint);
              const airSpike = hasMidairHold
                ? (charOutcome.releasedMidairChargeRatio ?? 0) > 0 && !charOutcome.releasedMidairFeint
                : spikeJustPressed;
              if (airFeint) {
                p.spikeBufferTimer = 0.14;
                p.pendingIsFeint = true;
                p.spikeDepthOverride = null;
                p.spikeAimX = aimX;
              } else if (airSpike) {
                p.spikeBufferTimer = 0.14;
                p.pendingIsFeint = false;
                p.spikeDepthOverride = inp.depthOverride ?? null;
                p.spikeAimX = aimX;
              }
              wantsAirFeint = Boolean(p.pendingIsFeint);
              airDepthOverride = p.spikeDepthOverride ?? null;
              if ((p.spikeBufferTimer ?? 0) > 0) {
                explicitActionIntent = 'spike';
                wantsAction = true;
              }
            }
          }
        } else {
          wantsJump = legacyJumpJustPressed;
          wantsAction = legacyActionJustPressed;
          if (charOutcome.requestJump && p.grounded) {
            wantsJump = true;
            wantsAction = false;
          }
          if ((charOutcome.releasedBlockJumpMult ?? 0) > 1 && p.grounded) {
            wantsJump = true;
          }
        }

        if (rt) {
          rt.prevJump = inp.jump;
          rt.prevAction = inp.action;
          rt.prevSkill = inp.skill;
          rt.prevSpike = spikeHeld;
          rt.prevRcv = rcvHeld;
          rt.prevSlide = slideHeld;
          rt.prevBlock = blockHeld;
          rt.prevFeint = feintHeld;
          rt.pendingJump = false;
          rt.pendingAction = false;
          rt.pendingSkill = false;
          rt.pendingSpike = false;
          rt.pendingRcv = false;
          rt.pendingSlide = false;
          rt.pendingBlock = false;
          rt.pendingFeint = false;
          rt.actionHoldSec = inp.action ? holdDuration : 0;
          rt.jumpHoldSec = jumpHeld ? jumpHoldDuration : 0;
          rt.spikeHoldSec = spikeHeld ? spikeHoldDuration : 0;
          rt.rcvHoldSec = rcvHeld ? rcvHoldDuration : 0;
          rt.blockHoldSec = blockHeld ? blockHoldDuration : 0;
        }
      } else if (!isStaggered) {
        const dec = this.ai.updatePlayerAI(
          p,
          this.players,
          this.ball,
          prediction,
          this.rules,
          this.difficulty,
          dt
        );
        moveInput = dec.moveDir;
        wantsJump = dec.wantsJump;
        wantsAction = dec.actionType !== null || dec.wantsDive;
        explicitActionIntent = dec.actionType === 'BLOCK' ? 'block' : dec.wantsDive ? 'slide' : null;
        wantsSkill = dec.wantsSkill;
        aimX = dec.aimXBias;
        aimY = dec.aimYBias;
        p.aiPlannedAttack = dec.attackType;
        p.aiPlannedSet = dec.setStyle;
      }

      // Skill activation
      if (wantsSkill && canActivateSkill(p) && activatePlayerSkill(p)) {
        this.pendingEvents.push({
          kind: 'skill',
          tick: this.tick,
          team: p.data.team,
          seatIndex: i,
          characterId: seat.characterId,
          x: p.x, y: p.y - 65,
          skillName: p.data.skill.name,
        });
      }

      // Horizontal velocity & clamping inside own half-court
      if (isStaggered) {
        const friction = CONFIG.physics.playerFrictionGround * 0.72 * dt;
        if (Math.abs(p.vx) <= friction) p.vx = 0;
        else p.vx -= Math.sign(p.vx) * friction;
      } else {
        p.vx = onlineVelocity(p, p.vx, p.grounded, moveInput, dt, mods.speedMult);
      }
      const beforeMoveX = p.x;
      p.x += p.vx * dt;

      const netHalf = CONFIG.court.netThickness * 0.5;
      const minX =
        p.data.team === 'left'
          ? Math.min(beforeMoveX, CONFIG.court.leftBoundX - 24)
          : CONFIG.court.netX + netHalf + CONFIG.court.playerNetBuffer;
      const maxX =
        p.data.team === 'left'
          ? CONFIG.court.netX - netHalf - CONFIG.court.playerNetBuffer
          : Math.max(beforeMoveX, CONFIG.court.rightBoundX + 24);
      p.x = Math.max(minX, Math.min(maxX, p.x));
      p.facing = p.data.team === 'left' ? 1 : -1;

      // Vertical jump & gravity with jump buffer + coyote time (matching offline feel)
      if (wantsJump) {
        p.jumpBufferTimer = CONFIG.physics.jumpBufferTime;
      }
      const held = seat?.clientId ? this.inputsByClient.get(seat.clientId)?.latest : undefined;
      const jumpHeld = !isHumanControlled || !!(held?.jump || held?.block ||
        (!held?.separateJump && held?.spike) || p.jumpChargeRatio || p.jumpChargePeakBoom);
      const takeoff = stepApproachAndJumpState(p, {
        moveDir: moveInput, jumpJustPressed: wantsJump, jumpHeld,
        nearNetBlock: explicitActionIntent === 'block', dt,
      });
      if (takeoff.triggerTakeoff) {
        p.vy = computeSpikeJumpVelocity(p, this.players, this.ball);
        p.grounded = false;
        p.jumpBufferTimer = 0;
        p.coyoteTimer = 0;
        p.jumpPeakY = p.y;
        p.jumpTime = 0;
        const cState = ensureCharState(p);
        cState.airSwingCount = 0;
        cState.airSwingCooldown = 0;
        cState.isSecondAirSwing = false;
        consumeActionStamina(p, 'jump');
        this.events.emit('onJumpTakeoff', {
          team: p.data.team,
          playerId: p.data.id,
          x: p.x,
          y: p.y,
          vy: p.vy,
          jumpHeightMult: cState.jumpHeightMult ?? mods.jumpMult,
          approachMomentum: Math.min(1, Math.abs(p.vx) / CONFIG.physics.playerBaseSpeed),
        });
      }

      if (!p.grounded) {
        const effGrav = computeEffectiveAirGravity(p, jumpHeld);
        p.vy += effGrav * dt;
        p.y += p.vy * dt;
        p.jumpTime += dt;
        if (p.y < p.jumpPeakY) p.jumpPeakY = p.y;
        if (p.y >= CONFIG.court.floorY) {
          beginLandingRecovery(p, Math.abs(p.vy));
          p.y = CONFIG.court.floorY;
          p.vy = 0;
          p.grounded = true;
          p.spikeBufferTimer = 0;
          this.characteristics.onPlayerLanding(p);
        }
      }

      if (Math.abs(p.vx) > 20 && p.grounded) {
        p.walkCycle += dt * Math.abs(p.vx) * 0.032;
      }

      if (p.grounded) this.aiBlockCommitted.delete(p);
      if (!isHumanControlled && explicitActionIntent === 'block') {
        // Commit once per jump. A mistimed block must leave an opening.
        if (!p.grounded && !this.aiBlockCommitted.has(p) && p.blockingActiveTimer <= 0) {
          armAction(p, this.ball, 0, 'block', aimX, aimY, false, null);
          if (p.blockingActiveTimer > 0) {
            this.aiBlockCommitted.add(p);
            const enhanced = p.skillActiveTimer > 0 && p.data.skill.trigger === 'block';
            p.blockingActiveTimer = CONFIG.block.activeDuration * (enhanced ? 1.2 : 1);
            p.animLockTimer = p.blockingActiveTimer;
            consumeActionStamina(p, 'block');
          }
        }
      } else if (wantsAction && isHumanControlled) {
        const touches = this.rules.touchTeam === p.data.team ? this.rules.touchCount : 0;
        armAction(p, this.ball, touches, explicitActionIntent ?? (p.grounded ? 'rcv' : 'spike'),
          explicitActionIntent === 'spike' ? p.spikeAimX ?? aimX : aimX, aimY, wantsAirFeint, airDepthOverride);
        if (p.pendingActionIntent === 'dive') p.facing = p.vx < 0 ? -1 : 1;
        p.spikeBufferTimer = 0;
      } else if (wantsAction && !this.aiBlockCommitted.has(p) && !p.pendingActionIntent && !p.spikeInputLocked && this.ball.contactLockTimer <= 0 && this.ball.lastTouchPlayerId !== p.data.id) {
        const hit = this.triggerPlayerAction(
          p,
          i,
          p.spikeAimX ?? aimX,
          aimY,
          explicitActionIntent,
          wantsAirFeint,
          airDepthOverride
        );
        if (hit && useExplicitChannels) {
          p.spikeBufferTimer = 0;
        }
        if (this.rallyPhase !== 'rally') break;
      }

      updatePlayerRig(p, dt);
    }

    if (this.rallyPhase !== 'rally') return;

    // 4. Step sub-stepped ball physics (100% authoritative)
    const prevBallX = this.ball.x;
    const stepRes = stepBallPhysics(this.ball, dt, this.players, {
      enableHitContacts: true,
    });
    const contact = stepRes.contactHit;
    if (contact && contact.hitboxKind !== 'block') {
      const p = contact.player;
      const spike = contact.hitboxKind === 'spikeHand';
      const intent = spike ? 'spike' : contact.hitboxKind === 'diveReach' ? 'slide' : 'rcv';
      this.triggerPlayerAction(p, this.players.indexOf(p),
        (spike ? p.spikeAimX : p.pendingActionAimX) ?? 0,
        (spike ? p.spikeAimY : p.pendingActionAimY) ?? 0,
        intent, !!p.pendingIsFeint, p.spikeDepthOverride ?? null, true, contact.hitboxY);
      if (spike) p.spikeContactApplied = true;
      p.pendingActionIntent = null;
      p.pendingActionTimer = 0;
      if (this.rallyPhase !== 'rally') return;
    }
    const netX = CONFIG.court.netX;
    if (this.rallyPhase === 'rally' && !stepRes.hitNet) {
      if (
        this.ball.lastTouchTeam === 'left' &&
        prevBallX < netX &&
        this.ball.x >= netX &&
        this.teamShield.left > 0
      ) {
        reduceRallyBreakCountOnNetClear(this.teamShield, 'left');
      } else if (
        this.ball.lastTouchTeam === 'right' &&
        prevBallX > netX &&
        this.ball.x <= netX &&
        this.teamShield.right > 0
      ) {
        reduceRallyBreakCountOnNetClear(this.teamShield, 'right');
      }
    }

    if (stepRes.blockedByPlayer) {
      const blocker = stepRes.blockedByPlayer;
      if (this.aiBlockCommitted.has(blocker)) {
        blocker.blockingActiveTimer = 0;
        if (blocker.lockedPose === 'block') blocker.lockedPose = null;
      }
      const seatIndex = this.players.indexOf(blocker);
      const incomingSpeedPx = Math.hypot(this.ball.vx, this.ball.vy);
      const attackerAttack = this.ball.lastAttackerAttack ?? 75;
      const blockCharMods = getCharacteristicModifiers(blocker, { isBlocking: true });
      const unbreakableBlock = blockCharMods.unbreakableBlock;
      const blockRes = resolveBlockContact(blocker, this.ball, this.randomFn, {
        unbreakableBlock,
      });
      const incomingShieldDmgMult = this.ball.shieldDamageMult ?? 1;
      this.ball.vx = blockRes.vx;
      this.ball.vy = blockRes.vy;
      this.ball.spin = blockRes.spin;
      this.ball.isServeBall = false;
      this.ball.isSkyballServe = false;
      this.ball.sweetSpotActive = false;
      this.ball.straightFlightActive = false;
      this.ball.straightFlightOrigTeam = null;
      this.ball.postPointBlastBounce = false;
      this.ball.shieldDamageMult = 1;
      this.ball.lastTouchTeam = blocker.data.team;
      this.ball.lastTouchPlayerId = blocker.data.id;
      this.ball.contactLockTimer = CONFIG.hitbox.perBallCooldownSec;
      const outcome = registerBallTouch(this.rules, blocker.data.team, true);
      this.rules = outcome.state;
      this.events.emit('onTouchRegistered', {
        team: blocker.data.team,
        playerId: blocker.data.id,
        touchCount: this.rules.touchCount,
        isBlock: true,
        fault: outcome.fault,
      });
      let blockShieldDamage = 0;
      if (blockRes.outcome === 'block_break') {
        const dmgRes = applyBlockBreakShieldDamage(
          this.teamShield,
          blocker,
          incomingSpeedPx,
          attackerAttack,
          incomingShieldDmgMult
        );
        blockShieldDamage = dmgRes.shieldDamage;
        blocker.vx = blockRes.blockerKnockbackVx ?? -blocker.facing * 240;
        blocker.animLockTimer = 0.34;
      }
      this.events.emit('onBlockContact', {
        team: blocker.data.team,
        playerId: blocker.data.id,
        outcome: blockRes.outcome,
        quality: blockRes.quality,
        timingBias: blockRes.timingBias ?? 'perfect',
        incomingSpeedPx,
        outgoingSpeedPx: Math.hypot(this.ball.vx, this.ball.vy),
        shieldDamage: blockShieldDamage,
        isBlockBreak: blockRes.outcome === 'block_break',
        ballX: this.ball.x,
        ballY: this.ball.y,
      });
      this.pendingEvents.push({
        kind: 'block',
        tick: this.tick,
        team: blocker.data.team,
        seatIndex: Math.max(0, seatIndex),
        characterId: this.seats[Math.max(0, seatIndex)]?.characterId,
        skillEnhanced: blocker.skillActiveTimer > 0 || blocker.skillArmed || !!blocker.charState?.rallyActive,
        x: Math.round(this.ball.x),
        y: Math.round(this.ball.y),
        outVx: Math.round(this.ball.vx),
        outVy: Math.round(this.ball.vy),
        blockBreak: blockRes.outcome === 'block_break',
      });
    }

    if (stepRes.hitNet) {
      this.pendingEvents.push({
        kind: 'net',
        tick: this.tick,
        x: Math.round(this.ball.x),
        y: Math.round(this.ball.y),
        intensity: Math.min(1, Math.hypot(this.ball.vx, this.ball.vy) / 850),
      });
    }

    if (stepRes.hitFloor) {
      const floorRes = resolveFloorLanding(this.rules, this.ball.x, this.ball.lastTouchTeam);
      this.handleScorePoint(floorRes.pointWinner, floorRes.state, floorRes.reason);
    }
  }

  public getSnapshot(nowMs: number = Date.now()): NetMatchSnapshot {
    return {
      roomCode: this.roomCode,
      tick: this.tick,
      serverTime: nowMs,
      rallyPhase: this.rallyPhase,
      serverSeat: this.players.indexOf(this.getServerPlayer()),
      serveMeter:
        this.rallyPhase === 'serve_tossed'
          ? Math.round(computeServeTimingProgress(this.serveTossElapsed, this.serveTossIdealTime) * 1000) / 1000
          : undefined,
      serveType:
        this.rallyPhase === 'serve_tossed' ? this.activeServeType : undefined,
      serveChargeRatio:
        this.rallyPhase === 'serve_ready' && this.serveChargeRatio > 0.01
          ? Math.round(this.serveChargeRatio * 100) / 100
          : undefined,
      leftScore: this.rules.leftScore,
      rightScore: this.rules.rightScore,
      targetScore: this.rules.targetScore,
      servingTeam: this.rules.servingTeam,
      touchTeam: this.rules.touchTeam,
      touchCount: this.rules.touchCount,
      winner: this.rules.winner,
      lastProcessedSeqByClient: { ...this.lastProcessedSeqByClient },
      ball: createNetBallSnapshot(this.ball),
      teamShield: toTeamShieldHudState(this.teamShield),
      players: this.players.map((p, idx) => {
        const seat = this.seats[idx];
        const pose: PoseName =
          p.lockedPose ??
          (!p.grounded
            ? 'jump'
            : Math.abs(p.vx) > 25
              ? 'run'
              : 'idle');
        return {
          seatIndex: idx,
          team: p.data.team,
          role: p.data.role,
          characterId: seat?.characterId ?? 'hana',
          x: Math.round(p.x * 10) / 10,
          y: Math.round(p.y * 10) / 10,
          vx: Math.round(p.vx * 10) / 10,
          vy: Math.round(p.vy * 10) / 10,
          facing: p.facing,
          grounded: p.grounded,
          pose,
          spikePhase: p.spikePhase !== 'none' ? p.spikePhase : undefined,
          attackKind: p.activeAttackType ?? undefined,
          animLockSec:
            p.animLockTimer > 0.01 ? Math.round(p.animLockTimer * 100) / 100 : undefined,
          jumpChargeRatio:
            (p.jumpChargeRatio ?? 0) > 0.01
              ? Math.round((p.jumpChargeRatio ?? 0) * 100) / 100
              : undefined,
          approachStage: p.approachStage && p.approachStage !== 'IDLE' ? p.approachStage : undefined,
          stamina: Math.round(p.stamina),
          maxStamina: Math.round(p.maxStamina),
          skillCooldown: Math.round(p.skillCooldown * 100) / 100,
          controlEpoch: seat?.clientId ? this.control.get(seat.clientId)?.epoch ?? 0 : 0,
          runtime: p.charState ? { ...p.charState, flags: { ...p.charState.flags }, stacks: { ...p.charState.stacks } } : undefined,
          jumpChargeActive: p.jumpChargeActive,
          jumpChargePeakBoom: p.jumpChargePeakBoom,
          takeoffVx: p.takeoffVx,
          teamTempoBuffTimer: p.teamTempoBuffTimer,
          skillActiveTimer: p.skillActiveTimer,
          skillArmed: p.skillArmed,
          actionCooldown: p.actionCooldown,
          skillActive: p.skillActiveTimer > 0 || p.skillArmed,
          conditionKind: p.condition?.kind ?? 'neutral',
          isHuman: p.data.isHuman,
          clientId: seat?.clientId ?? null,
        };
      }),
    };
  }
}
