import { ALL_PLAYABLE_CHARACTERS } from '../characters.ts';
import {
  MAX_ONLINE_MMR,
  MIN_ONLINE_MMR,
  type RankTierId,
} from '../ranked.ts';
import type {
  ApproachJumpStage,
  BallEntity,
  FaultReason,
  PlayerConditionKind,
  PlayerEntity,
  PlayerRole,
  PoseName,
  RallyPhase,
  ServeType,
  TeamShieldHudState,
  TeamSide,
  TimingGrade,
} from '../types.ts';

// Shared WebSocket protocol types and strict input sanitizers for Spike Girls Multiplayer.
// All incoming client payloads are treated as untrusted and validated strictly on the server.

export const ONLINE_SEASON_NAME = 'Mùa 1 · Ánh Sao Mùa Hè';

export type MultiplayerMode = '1v1' | '2v2' | '3v3';
export type RoomStatus = 'lobby' | 'countdown' | 'playing' | 'gameover';
export type ConnectionQuality = 'excellent' | 'good' | 'fair' | 'poor' | 'offline';
export type QuickEmoteId = 'nice' | 'toss' | 'block' | 'hype' | 'sorry' | 'gg';

export interface QuickEmoteDef {
  id: QuickEmoteId;
  label: string;
  shortKey: string;
  accentColor: string;
}

export const QUICK_EMOTES: readonly QuickEmoteDef[] = [
  { id: 'nice', label: 'Đỡ đẹp!', shortKey: '1', accentColor: '#22C55E' },
  { id: 'toss', label: 'Chuyền cho mình!', shortKey: '2', accentColor: '#38BDF8' },
  { id: 'block', label: 'Chắn lưới nào!', shortKey: '3', accentColor: '#F59E0B' },
  { id: 'hype', label: 'Lên tinh thần!', shortKey: '4', accentColor: '#F07862' },
  { id: 'sorry', label: 'Xin lỗi nhé!', shortKey: '5', accentColor: '#A78BFA' },
  { id: 'gg', label: 'Trận đấu hay!', shortKey: '6', accentColor: '#F4C96B' },
] as const;

export interface RoomEmoteBroadcast {
  roomCode: string;
  seatIndex: number | null;
  clientId: string;
  playerName: string;
  characterId: string;
  emoteId: QuickEmoteId;
  sentAt: number;
}

export interface LeaderboardEntry {
  playerKey: string;
  playerName: string;
  characterId: string;
  mmr: number;
  tierId: RankTierId;
  wins: number;
  losses: number;
  winStreak: number;
  lastPlayedAt: number;
}

export interface PlayerInputFrame {
  seq: number;
  controlEpoch?: number;
  left: boolean;
  right: boolean;
  jump: boolean;
  action: boolean;
  skill: boolean;
  axisX: number; // Clamped [-1, 1]
  axisY: number; // Clamped [-1, 1]
  clientTime: number;
  spike?: boolean;
  rcv?: boolean;
  slide?: boolean;
  block?: boolean;
  feint?: boolean;
  depthOverride?: 'short' | 'deep' | null;
  separateJump?: boolean;
}

export interface RoomSeatState {
  seatIndex: number; // 0..5 (0..2 = left team, 3..5 = right team)
  team: TeamSide;
  role: PlayerRole;
  isAi: boolean;
  clientId: string | null;
  playerName: string;
  characterId: string;
  ready: boolean;
  connected: boolean;
  pingMs: number;
  breakthroughLevel?: number;
  specPresetIndex?: 0 | 1 | 2;
  specAllocatedPoints?: Record<string, number>;
  specUnlockedNodes?: string[];
}

export interface RoomSnapshot {
  roomCode: string;
  mode: MultiplayerMode;
  status: RoomStatus;
  hostClientId: string | null;
  allowCharacterSwitch?: boolean;
  targetScore: number;
  countdownSec: number;
  createdAt: number;
  spectatorCount: number;
  seats: RoomSeatState[];
}

export interface PublicRoomSummary {
  roomCode: string;
  mode: MultiplayerMode;
  status: RoomStatus;
  targetScore: number;
  humanCount: number;
  maxHumans: number;
  spectatorCount: number;
  hostName: string;
}

export interface NetBallSnapshot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  spin: number;
  lastTouchTeam: TeamSide | null;
  inPlay: boolean;
  contactLockTimer?: number;
  lastTouchPlayerId?: string | null;
  sweetSpotActive?: boolean;
  isServeBall?: boolean;
  lastAttackerAttack?: number;
  shieldDamageMult?: number;
  /** Lightweight special-state flags for 1:1 online trail & VFX parity */
  isThunderSpike?: boolean;
  isFloatServe?: boolean;
  isSkyballServe?: boolean;
  straightFlightActive?: boolean;
  ballTrailElement?: BallEntity['ballTrailElement'];
}

export interface NetPlayerSnapshot {
  seatIndex: number;
  team: TeamSide;
  role: PlayerRole;
  characterId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  pose: PoseName;
  /** Lightweight animation sync fields matching offline rig state */
  spikePhase?: PlayerEntity['spikePhase'];
  attackKind?: PlayerEntity['activeAttackType'];
  animLockSec?: number;
  jumpChargeRatio?: number;
  approachStage?: ApproachJumpStage;
  stamina: number;
  maxStamina: number;
  skillCooldown: number;
  skillActive: boolean;
  runtime?: PlayerEntity['charState'];
  jumpChargeActive?: boolean;
  jumpChargePeakBoom?: boolean;
  takeoffVx?: number;
  teamTempoBuffTimer?: number;
  skillActiveTimer?: number;
  skillArmed?: boolean;
  controlEpoch?: number;
  actionCooldown?: number;
  conditionKind?: PlayerConditionKind;
  isHuman: boolean;
  clientId: string | null;
}

export interface NetMatchSnapshot {
  roomCode: string;
  tick: number;
  serverTime: number;
  rallyPhase: RallyPhase;
  serverSeat?: number;
  serveMeter?: number;
  serveType?: ServeType;
  serveChargeRatio?: number;
  leftScore: number;
  rightScore: number;
  targetScore: number;
  servingTeam: TeamSide;
  touchTeam: TeamSide | null;
  touchCount: number;
  winner: TeamSide | null;
  lastProcessedSeqByClient: Record<string, number>;
  ball: NetBallSnapshot;
  teamShield?: TeamShieldHudState;
  players: NetPlayerSnapshot[];
}

export type NetMatchEvent =
  | {
      kind: 'serve';
      skillEnhanced?: boolean;
      tick: number;
      team: TeamSide;
      seatIndex: number;
      characterId?: string;
      x: number;
      y: number;
      outVx?: number;
      outVy?: number;
      isJumpServe: boolean;
      serveType?: ServeType;
      timingGrade?: TimingGrade;
    }
  | {
      kind: 'net';
      tick: number;
      x: number;
      y: number;
      intensity: number;
    }
  | {
      kind: 'hit';
      skillEnhanced?: boolean;
      tick: number;
      team: TeamSide;
      seatIndex: number;
      characterId?: string;
      action: 'receive' | 'set' | 'spike' | 'dive';
      x: number;
      y: number;
      outVx?: number;
      outVy?: number;
      incomingSpeedPx?: number;
      speedPx: number;
      perfect: boolean;
      shieldBroken?: boolean;
      chanceBall?: boolean;
    }
  | {
      kind: 'block';
      skillEnhanced?: boolean;
      tick: number;
      team: TeamSide;
      seatIndex: number;
      characterId?: string;
      x: number;
      y: number;
      outVx?: number;
      outVy?: number;
      blockBreak?: boolean;
    }
  | {
      kind: 'skill';
      x?: number;
      y?: number;
      tick: number;
      team: TeamSide;
      seatIndex: number;
      characterId: string;
      skillName: string;
    }
  | {
      kind: 'score';
      targetScore?: number;
      servingTeam?: TeamSide;
      tick: number;
      pointWinner: TeamSide;
      leftScore: number;
      rightScore: number;
      faultReason: FaultReason | null;
    }
  | {
      kind: 'match_end';
      tick: number;
      winner: TeamSide;
      leftScore: number;
      rightScore: number;
    };

// === CLIENT -> SERVER MESSAGES ===

export type ClientMessage =
  | { type: 'hello'; playerName?: string; characterId?: string; mmr?: number }
  | {
      type: 'create_room';
      mode?: MultiplayerMode;
      targetScore?: number;
      playerName?: string;
      characterId?: string;
      mmr?: number;
    }
  | {
      type: 'join_room';
      roomCode: string;
      playerName?: string;
      characterId?: string;
      mmr?: number;
    }
  | {
      type: 'join_spectator';
      roomCode: string;
      playerName?: string;
    }
  | {
      type: 'quick_match';
      mode?: MultiplayerMode;
      targetScore?: number;
      playerName?: string;
      characterId?: string;
      mmr?: number;
    }
  | { type: 'list_rooms' }
  | { type: 'request_leaderboard' }
  | { type: 'leave_room' }
  | { type: 'set_ready'; ready: boolean }
  | { type: 'select_slot'; seatIndex: number }
  | { type: 'select_character'; characterId: string }
  | { type: 'emote'; emoteId: QuickEmoteId }
  | { type: 'switch_setting'; enabled: boolean }
  | { type: 'switch_player'; role?: PlayerRole; epoch: number }
  | { type: 'start_match'; allowSoloBot?: boolean }
  | { type: 'rematch' }
  | { type: 'input'; frame: PlayerInputFrame }
  | { type: 'ping'; clientTime: number }
  | { type: 'reconnect'; clientId: string; reconnectToken: string; roomCode?: string };

// === SERVER -> CLIENT MESSAGES ===

export type ServerMessage =
  | {
      type: 'welcome';
      clientId: string;
      reconnectToken: string;
      serverTime: number;
      tickRateHz: number;
      snapshotRateHz: number;
    }
  | { type: 'room_state'; room: RoomSnapshot }
  | { type: 'room_list'; rooms: PublicRoomSummary[] }
  | { type: 'room_left'; roomCode: string }
  | { type: 'room_emote'; emote: RoomEmoteBroadcast }
  | { type: 'leaderboard'; seasonName: string; entries: LeaderboardEntry[] }
  | { type: 'match_snapshot'; snapshot: NetMatchSnapshot }
  | { type: 'match_events'; roomCode: string; events: NetMatchEvent[] }
  | { type: 'pong'; clientTime: number; serverTime: number }
  | { type: 'error'; code: string; message: string };

// === STRICT INPUT VALIDATION & SANITIZATION ===

const VALID_PLAYABLE_IDS = new Set<string>(ALL_PLAYABLE_CHARACTERS.map((c) => c.id));
const VALID_MODES = new Set<MultiplayerMode>(['1v1', '2v2', '3v3']);
const VALID_EMOTE_IDS = new Set<QuickEmoteId>(QUICK_EMOTES.map((e) => e.id));

export function getMaxHumansPerTeam(mode: MultiplayerMode): number {
  if (mode === '1v1') return 1;
  if (mode === '2v2') return 2;
  return 3;
}

export function sanitizeMultiplayerMode(raw: unknown): MultiplayerMode {
  return typeof raw === 'string' && VALID_MODES.has(raw as MultiplayerMode)
    ? (raw as MultiplayerMode)
    : '1v1';
}

export function sanitizeEmoteId(raw: unknown): QuickEmoteId | null {
  return typeof raw === 'string' && VALID_EMOTE_IDS.has(raw as QuickEmoteId)
    ? (raw as QuickEmoteId)
    : null;
}

export function getQuickEmoteDef(emoteId: QuickEmoteId): QuickEmoteDef {
  return QUICK_EMOTES.find((e) => e.id === emoteId) ?? QUICK_EMOTES[0];
}

export function sanitizeInitialMmr(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined;
  return Math.max(MIN_ONLINE_MMR, Math.min(MAX_ONLINE_MMR, Math.round(raw)));
}

export function sanitizePlayerName(raw: unknown, fallback = 'Cầu thủ'): string {
  if (typeof raw !== 'string') return fallback;
  // Strip control characters and angle brackets, keep readable Unicode names up to 20 chars
  const cleaned = raw
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, 20);
  return cleaned.length > 0 ? cleaned : fallback;
}

export function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const normalized = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  if (normalized.length < 4 || normalized.length > 6) return null;
  return normalized;
}

export function sanitizeCharacterId(raw: unknown, fallback = 'hana'): string {
  if (typeof raw === 'string' && VALID_PLAYABLE_IDS.has(raw)) {
    return raw;
  }
  return fallback;
}

export function sanitizeTargetScore(raw: unknown): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return 5;
  const rounded = Math.round(raw);
  return Math.max(3, Math.min(15, rounded));
}

export function sanitizeInputFrame(raw: unknown): PlayerInputFrame | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const obj = raw as Record<string, unknown>;
  const seq =
    typeof obj.seq === 'number' && Number.isFinite(obj.seq) && obj.seq >= 0
      ? Math.floor(obj.seq)
      : null;
  if (seq === null || !Number.isSafeInteger(seq)) return null;

  const clampAxis = (v: unknown): number => {
    if (typeof v !== 'number' || !Number.isFinite(v)) return 0;
    return Math.max(-1, Math.min(1, v));
  };

  return {
    seq,
    controlEpoch: typeof obj.controlEpoch === 'number' ? obj.controlEpoch : undefined,
    left: Boolean(obj.left),
    right: Boolean(obj.right),
    jump: Boolean(obj.jump),
    action: Boolean(obj.action),
    skill: Boolean(obj.skill),
    axisX: clampAxis(obj.axisX),
    axisY: clampAxis(obj.axisY),
    clientTime:
      typeof obj.clientTime === 'number' && Number.isFinite(obj.clientTime)
        ? obj.clientTime
        : 0,
    spike: typeof obj.spike === 'boolean' ? obj.spike : undefined,
    rcv: typeof obj.rcv === 'boolean' ? obj.rcv : undefined,
    slide: typeof obj.slide === 'boolean' ? obj.slide : undefined,
    block: typeof obj.block === 'boolean' ? obj.block : undefined,
    feint: typeof obj.feint === 'boolean' ? obj.feint : undefined,
    depthOverride:
      obj.depthOverride === 'short' || obj.depthOverride === 'deep' ? obj.depthOverride : null,
    separateJump: typeof obj.separateJump === 'boolean' ? obj.separateJump : undefined,
  };
}

export function parseClientMessage(rawText: string): ClientMessage | null {
  if (typeof rawText !== 'string' || rawText.length === 0 || rawText.length > 8192) {
    return null;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return null;
  }
  const obj = parsed as Record<string, unknown>;
  const type = obj.type;
  if (typeof type !== 'string') return null;

  switch (type) {
    case 'hello':
      return {
        type: 'hello',
        playerName: typeof obj.playerName === 'string' ? sanitizePlayerName(obj.playerName) : undefined,
        characterId:
          typeof obj.characterId === 'string' ? sanitizeCharacterId(obj.characterId) : undefined,
        mmr: sanitizeInitialMmr(obj.mmr),
      };
    case 'create_room':
      return {
        type: 'create_room',
        mode: sanitizeMultiplayerMode(obj.mode),
        targetScore: sanitizeTargetScore(obj.targetScore),
        playerName: typeof obj.playerName === 'string' ? sanitizePlayerName(obj.playerName) : undefined,
        characterId:
          typeof obj.characterId === 'string' ? sanitizeCharacterId(obj.characterId) : undefined,
        mmr: sanitizeInitialMmr(obj.mmr),
      };
    case 'join_room': {
      const code = sanitizeRoomCode(obj.roomCode);
      if (!code) return null;
      return {
        type: 'join_room',
        roomCode: code,
        playerName: typeof obj.playerName === 'string' ? sanitizePlayerName(obj.playerName) : undefined,
        characterId:
          typeof obj.characterId === 'string' ? sanitizeCharacterId(obj.characterId) : undefined,
        mmr: sanitizeInitialMmr(obj.mmr),
      };
    }
    case 'join_spectator': {
      const code = sanitizeRoomCode(obj.roomCode);
      if (!code) return null;
      return {
        type: 'join_spectator',
        roomCode: code,
        playerName: typeof obj.playerName === 'string' ? sanitizePlayerName(obj.playerName) : undefined,
      };
    }
    case 'quick_match':
      return {
        type: 'quick_match',
        mode: sanitizeMultiplayerMode(obj.mode),
        targetScore: sanitizeTargetScore(obj.targetScore),
        playerName: typeof obj.playerName === 'string' ? sanitizePlayerName(obj.playerName) : undefined,
        characterId:
          typeof obj.characterId === 'string' ? sanitizeCharacterId(obj.characterId) : undefined,
        mmr: sanitizeInitialMmr(obj.mmr),
      };
    case 'list_rooms':
      return { type: 'list_rooms' };
    case 'request_leaderboard':
      return { type: 'request_leaderboard' };
    case 'leave_room':
      return { type: 'leave_room' };
    case 'set_ready':
      return { type: 'set_ready', ready: Boolean(obj.ready) };
    case 'select_slot': {
      if (typeof obj.seatIndex !== 'number' || !Number.isInteger(obj.seatIndex)) return null;
      if (obj.seatIndex < 0 || obj.seatIndex > 5) return null;
      return { type: 'select_slot', seatIndex: obj.seatIndex };
    }
    case 'select_character':
      if (typeof obj.characterId !== 'string') return null;
      return { type: 'select_character', characterId: sanitizeCharacterId(obj.characterId) };
    case 'emote': {
      const emoteId = sanitizeEmoteId(obj.emoteId);
      if (!emoteId) return null;
      return { type: 'emote', emoteId };
    }
    case 'switch_setting':
      return typeof obj.enabled === 'boolean' ? { type: 'switch_setting', enabled: obj.enabled } : null;
    case 'switch_player':
      if (typeof obj.epoch !== 'number' || !Number.isSafeInteger(obj.epoch)) return null;
      if (obj.role !== undefined && obj.role !== 'WS' && obj.role !== 'S' && obj.role !== 'MB') return null;
      return { type: 'switch_player', role: obj.role as PlayerRole | undefined, epoch: obj.epoch };
    case 'start_match':
      return { type: 'start_match', allowSoloBot: Boolean(obj.allowSoloBot) };
    case 'rematch':
      return { type: 'rematch' };
    case 'input': {
      const frame = sanitizeInputFrame(obj.frame);
      if (!frame) return null;
      return { type: 'input', frame };
    }
    case 'ping':
      return {
        type: 'ping',
        clientTime:
          typeof obj.clientTime === 'number' && Number.isFinite(obj.clientTime)
            ? obj.clientTime
            : Date.now(),
      };
    case 'reconnect': {
      if (typeof obj.clientId !== 'string' || typeof obj.reconnectToken !== 'string') return null;
      const clientId = obj.clientId.slice(0, 64);
      const token = obj.reconnectToken.slice(0, 96);
      if (!clientId || !token) return null;
      return {
        type: 'reconnect',
        clientId,
        reconnectToken: token,
        roomCode: obj.roomCode ? (sanitizeRoomCode(obj.roomCode) ?? undefined) : undefined,
      };
    }
    default:
      return null;
  }
}

export function classifyConnectionQuality(pingMs: number, connected: boolean): ConnectionQuality {
  if (!connected) return 'offline';
  if (pingMs < 55) return 'excellent';
  if (pingMs < 115) return 'good';
  if (pingMs < 190) return 'fair';
  return 'poor';
}

export function createNetBallSnapshot(ball: BallEntity): NetBallSnapshot {
  const snap: NetBallSnapshot = {
    x: Math.round(ball.x * 10) / 10,
    y: Math.round(ball.y * 10) / 10,
    vx: Math.round(ball.vx * 10) / 10,
    vy: Math.round(ball.vy * 10) / 10,
    spin: Math.round(ball.spin * 100) / 100,
    lastTouchTeam: ball.lastTouchTeam,
    inPlay: ball.inPlay,
    contactLockTimer: ball.contactLockTimer,
    lastTouchPlayerId: ball.lastTouchPlayerId,
    sweetSpotActive: ball.sweetSpotActive,
    isServeBall: ball.isServeBall,
    lastAttackerAttack: ball.lastAttackerAttack,
    shieldDamageMult: ball.shieldDamageMult,
  };
  if (ball.isThunderSpike) snap.isThunderSpike = true;
  if (ball.isFloatServe) snap.isFloatServe = true;
  if (ball.isSkyballServe) snap.isSkyballServe = true;
  if (ball.straightFlightActive) snap.straightFlightActive = true;
  if (ball.ballTrailElement && ball.ballTrailElement !== 'none') {
    snap.ballTrailElement = ball.ballTrailElement;
  }
  return snap;
}
