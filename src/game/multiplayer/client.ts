import { CONFIG } from '../config';
import {
  classifyConnectionQuality,
  ONLINE_SEASON_NAME,
  type ClientMessage,
  type ConnectionQuality,
  type LeaderboardEntry,
  type MultiplayerMode,
  type NetBallSnapshot,
  type NetMatchEvent,
  type NetMatchSnapshot,
  type NetPlayerSnapshot,
  type PlayerInputFrame,
  type PublicRoomSummary,
  type QuickEmoteId,
  type RoomEmoteBroadcast,
  type RoomSnapshot,
  type ServerMessage,
} from './protocol';

// Client-side Multiplayer Networking Layer & Snapshot Interpolation Buffer.
// Connects to /ws/multiplayer, maintains reconnect credentials strictly in memory
// (never persisted to localStorage), measures RTT ping, and smoothly interpolates
// 20Hz authoritative snapshots for 60Hz rendering.

export type ClientConnectionState = 'disconnected' | 'connecting' | 'connected' | 'reconnecting';

export interface MultiplayerClientState {
  connectionState: ClientConnectionState;
  clientId: string | null;
  pingMs: number;
  quality: ConnectionQuality;
  tickRateHz: number;
  snapshotRateHz: number;
  room: RoomSnapshot | null;
  isSpectator: boolean;
  publicRooms: PublicRoomSummary[];
  leaderboard: LeaderboardEntry[];
  seasonName: string;
  recentEmotes: RoomEmoteBroadcast[];
  latestSnapshot: NetMatchSnapshot | null;
  lastError: { code: string; message: string } | null;
}

export interface MultiplayerServerStatusResponse {
  ok: boolean;
  uptimeSec: number;
  tickRateHz: number;
  snapshotRateHz: number;
  activeRooms: number;
  playingRooms: number;
  onlineClients: number;
  supportedModes: MultiplayerMode[];
}

export interface MultiplayerLeaderboardResponse {
  ok: boolean;
  seasonName: string;
  entries: LeaderboardEntry[];
}

interface BufferedSnapshot {
  snapshot: NetMatchSnapshot;
  receivedAtMs: number;
}

export const DEFAULT_INTERPOLATION_DELAY_MS = 48;
const MAX_EXTRAPOLATION_MS = 65;
const MAX_SNAPSHOT_BUFFER = 24;
const TELEPORT_SNAP_THRESHOLD_PX = 340;
const PING_INTERVAL_MS = 2000;
const RECONNECT_DELAYS_MS = [500, 1000, 2000, 4000, 6000];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function cloneSnapshot(snap: NetMatchSnapshot): NetMatchSnapshot {
  return {
    ...snap,
    lastProcessedSeqByClient: { ...snap.lastProcessedSeqByClient },
    ball: { ...snap.ball },
    players: snap.players.map((p) => ({ ...p })),
  };
}

/**
 * Pure snapshot interpolation buffer bridging 20Hz server broadcasts to smooth 60Hz rendering.
 */
export class SnapshotInterpolator {
  private buffer: BufferedSnapshot[] = [];
  private interpolationDelayMs: number;
  private maxExtrapolationMs: number;
  private serverOffsetMs: number | null = null;

  constructor(options?: { interpolationDelayMs?: number; maxExtrapolationMs?: number }) {
    this.interpolationDelayMs = options?.interpolationDelayMs ?? DEFAULT_INTERPOLATION_DELAY_MS;
    this.maxExtrapolationMs = options?.maxExtrapolationMs ?? MAX_EXTRAPOLATION_MS;
  }

  public clear(): void {
    this.buffer = [];
    this.serverOffsetMs = null;
  }

  public getBufferLength(): number {
    return this.buffer.length;
  }

  public getLatest(): NetMatchSnapshot | null {
    if (this.buffer.length === 0) return null;
    return this.buffer[this.buffer.length - 1].snapshot;
  }

  public push(snapshot: NetMatchSnapshot, receivedAtMs: number = Date.now()): void {
    const latest = this.buffer.length > 0 ? this.buffer[this.buffer.length - 1].snapshot : null;
    if (latest && snapshot.tick < latest.tick) {
      return; // Ignore stale out-of-order packets
    }

    const observedOffset = snapshot.serverTime - receivedAtMs;
    if (this.serverOffsetMs === null) {
      this.serverOffsetMs = observedOffset;
    } else {
      // Gently slew clock offset so minor jitter never causes render jumps
      this.serverOffsetMs = lerp(this.serverOffsetMs, observedOffset, 0.12);
    }

    if (latest && snapshot.tick === latest.tick) {
      this.buffer[this.buffer.length - 1] = { snapshot, receivedAtMs };
    } else {
      this.buffer.push({ snapshot, receivedAtMs });
      if (this.buffer.length > MAX_SNAPSHOT_BUFFER) {
        this.buffer.shift();
      }
    }
  }

  /**
   * Samples an interpolated snapshot at the current client wall clock minus interpolation delay.
   */
  public sample(nowMs: number = Date.now()): NetMatchSnapshot | null {
    if (this.buffer.length === 0) return null;
    const offset = this.serverOffsetMs ?? 0;
    const renderServerTime = nowMs + offset - this.interpolationDelayMs;
    return this.sampleAtServerTime(renderServerTime);
  }

  /**
   * Pure deterministic interpolation at a specific server timestamp (ms).
   */
  public sampleAtServerTime(renderServerTimeMs: number): NetMatchSnapshot | null {
    const count = this.buffer.length;
    if (count === 0) return null;

    const first = this.buffer[0].snapshot;
    if (count === 1 || renderServerTimeMs <= first.serverTime) {
      return cloneSnapshot(first);
    }

    const last = this.buffer[count - 1].snapshot;
    if (renderServerTimeMs >= last.serverTime) {
      const extraMs = Math.min(this.maxExtrapolationMs, renderServerTimeMs - last.serverTime);
      if (extraMs <= 0) return cloneSnapshot(last);
      const extraSec = extraMs / 1000;
      const extrapolated = cloneSnapshot(last);
      if (extrapolated.ball.inPlay) {
        extrapolated.ball.x += extrapolated.ball.vx * extraSec;
        if (extrapolated.ball.straightFlightActive) {
          extrapolated.ball.y += extrapolated.ball.vy * extraSec;
        } else {
          const g = CONFIG.physics.ballGravity;
          extrapolated.ball.y += extrapolated.ball.vy * extraSec + 0.5 * g * extraSec * extraSec;
          extrapolated.ball.vy += g * extraSec;
        }
      }
      for (const p of extrapolated.players) {
        p.x += p.vx * extraSec;
        p.y += p.vy * extraSec;
      }
      return extrapolated;
    }

    // Locate bracketing snapshots [older, newer] around renderServerTimeMs
    let older = first;
    let newer = last;
    for (let i = 0; i < count - 1; i++) {
      const a = this.buffer[i].snapshot;
      const b = this.buffer[i + 1].snapshot;
      if (a.serverTime <= renderServerTimeMs && renderServerTimeMs <= b.serverTime) {
        older = a;
        newer = b;
        break;
      }
    }

    const span = newer.serverTime - older.serverTime;
    const alpha = span > 0 ? Math.max(0, Math.min(1, (renderServerTimeMs - older.serverTime) / span)) : 1;

    const ballJump = Math.hypot(newer.ball.x - older.ball.x, newer.ball.y - older.ball.y);
    const snapBall = older.touchTeam !== newer.touchTeam || older.touchCount !== newer.touchCount || older.rallyPhase !== newer.rallyPhase || ballJump > TELEPORT_SNAP_THRESHOLD_PX;
    const ball: NetBallSnapshot = snapBall
      ? { ...newer.ball }
      : {
          ...newer.ball,
          x: lerp(older.ball.x, newer.ball.x, alpha),
          y: lerp(older.ball.y, newer.ball.y, alpha),
          vx: lerp(older.ball.vx, newer.ball.vx, alpha),
          vy: lerp(older.ball.vy, newer.ball.vy, alpha),
          spin: lerp(older.ball.spin, newer.ball.spin, alpha),
        };

    const olderBySeat = new Map<number, NetPlayerSnapshot>();
    for (const p of older.players) {
      olderBySeat.set(p.seatIndex, p);
    }

    const snapAllForServeReset =
      older.rallyPhase !== newer.rallyPhase && newer.rallyPhase === 'serve_ready';
    const players: NetPlayerSnapshot[] = newer.players.map((np) => {
      const op = olderBySeat.get(np.seatIndex);
      if (
        snapAllForServeReset ||
        !op ||
        Math.hypot(np.x - op.x, np.y - op.y) > TELEPORT_SNAP_THRESHOLD_PX
      ) {
        return { ...np };
      }
      return {
        ...np,
        x: lerp(op.x, np.x, alpha),
        y: lerp(op.y, np.y, alpha),
        vx: lerp(op.vx, np.vx, alpha),
        vy: lerp(op.vy, np.vy, alpha),
        stamina: lerp(op.stamina, np.stamina, alpha),
        jumpChargeRatio:
          np.jumpChargeRatio !== undefined || op.jumpChargeRatio !== undefined
            ? lerp(op.jumpChargeRatio ?? 0, np.jumpChargeRatio ?? 0, alpha)
            : undefined,
      };
    });

    return {
      ...newer,
      lastProcessedSeqByClient: { ...newer.lastProcessedSeqByClient },
      ball,
      players,
    };
  }
}

export function resolveDefaultMultiplayerWsUrl(): string {
  if (typeof window === 'undefined' || !window.location) {
    return 'ws://localhost:3000/ws/multiplayer';
  }
  const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${protocol}//${window.location.host}/ws/multiplayer`;
}

export async function fetchMultiplayerServerStatus(): Promise<MultiplayerServerStatusResponse | null> {
  try {
    const res = await fetch('/api/multiplayer/status', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as MultiplayerServerStatusResponse;
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

export async function fetchMultiplayerLeaderboard(): Promise<MultiplayerLeaderboardResponse | null> {
  try {
    const res = await fetch('/api/multiplayer/leaderboard', {
      method: 'GET',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as MultiplayerLeaderboardResponse;
    return data && data.ok ? data : null;
  } catch {
    return null;
  }
}

/**
 * Browser WebSocket client for Spike Girls authoritative multiplayer.
 */
export class MultiplayerClient {
  public readonly interpolator = new SnapshotInterpolator();

  private url: string;
  private ws: WebSocket | null = null;
  private reconnectToken: string | null = null; // Kept strictly in memory (never localStorage)
  private desiredProfile: { playerName?: string; characterId?: string; mmr?: number } = {};
  private intentionalDisconnect = false;
  private reconnectAttempt = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private inputSeq = 0;

  private state: MultiplayerClientState = {
    connectionState: 'disconnected',
    clientId: null,
    pingMs: 0,
    quality: 'offline',
    tickRateHz: 60,
    snapshotRateHz: 30,
    room: null,
    isSpectator: false,
    publicRooms: [],
    leaderboard: [],
    seasonName: ONLINE_SEASON_NAME,
    recentEmotes: [],
    latestSnapshot: null,
    lastError: null,
  };

  private stateListeners = new Set<(state: MultiplayerClientState) => void>();
  private eventListeners = new Set<(events: NetMatchEvent[]) => void>();
  private emoteListeners = new Set<(emote: RoomEmoteBroadcast) => void>();
  private errorListeners = new Set<(err: { code: string; message: string }) => void>();

  constructor(url?: string) {
    this.url = url ?? resolveDefaultMultiplayerWsUrl();
  }

  public getState(): MultiplayerClientState {
    return { ...this.state };
  }

  public onStateChange(listener: (state: MultiplayerClientState) => void): () => void {
    this.stateListeners.add(listener);
    listener(this.getState());
    return () => {
      this.stateListeners.delete(listener);
    };
  }

  public onEvents(listener: (events: NetMatchEvent[]) => void): () => void {
    this.eventListeners.add(listener);
    return () => {
      this.eventListeners.delete(listener);
    };
  }

  public onEmote(listener: (emote: RoomEmoteBroadcast) => void): () => void {
    this.emoteListeners.add(listener);
    return () => {
      this.emoteListeners.delete(listener);
    };
  }

  public onError(listener: (err: { code: string; message: string }) => void): () => void {
    this.errorListeners.add(listener);
    return () => {
      this.errorListeners.delete(listener);
    };
  }

  public connect(profile?: { playerName?: string; characterId?: string; mmr?: number }): void {
    if (profile) {
      this.desiredProfile = { ...this.desiredProfile, ...profile };
    }
    this.intentionalDisconnect = false;
    this.clearReconnectTimer();

    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.patchState({
      connectionState: this.reconnectAttempt > 0 ? 'reconnecting' : 'connecting',
      lastError: null,
    });

    let socket: WebSocket;
    try {
      socket = new WebSocket(this.url);
    } catch {
      this.patchState({
        connectionState: 'disconnected',
        quality: 'offline',
        lastError: {
          code: 'WS_UNAVAILABLE',
          message: 'Không thể khởi tạo kết nối WebSocket.',
        },
      });
      return;
    }
    this.ws = socket;

    socket.onopen = () => {
      this.reconnectAttempt = 0;
      this.patchState({
        connectionState: 'connected',
        quality: classifyConnectionQuality(this.state.pingMs, true),
        lastError: null,
      });

      // Attempt authenticated session restore if we previously held an active session
      if (this.state.clientId && this.reconnectToken) {
        this.send({
          type: 'reconnect',
          clientId: this.state.clientId,
          reconnectToken: this.reconnectToken,
          roomCode: this.state.room?.roomCode,
        });
      } else if (
        this.desiredProfile.playerName ||
        this.desiredProfile.characterId ||
        this.desiredProfile.mmr !== undefined
      ) {
        this.send({
          type: 'hello',
          playerName: this.desiredProfile.playerName,
          characterId: this.desiredProfile.characterId,
          mmr: this.desiredProfile.mmr,
        });
      }

      this.sendPing();
      this.startPingLoop();
    };

    socket.onmessage = (event) => {
      if (socket !== this.ws) return;
      const text = typeof event.data === 'string' ? event.data : '';
      if (!text) return;
      let msg: ServerMessage;
      try {
        msg = JSON.parse(text) as ServerMessage;
      } catch {
        return;
      }
      this.handleServerMessage(msg);
    };

    socket.onerror = () => {
      // Browser fires onclose immediately after onerror; handle transition cleanly there
    };

    socket.onclose = () => {
      if (this.ws && socket !== this.ws) return;
      this.stopPingLoop();
      this.interpolator.clear();
      this.state.latestSnapshot = null;
      if (this.ws === socket) {
        this.ws = null;
      }
      if (this.intentionalDisconnect) {
        this.patchState({
          connectionState: 'disconnected',
          quality: 'offline',
          room: null,
          latestSnapshot: null,
        });
        return;
      }
      this.scheduleReconnect();
    };
  }

  public disconnect(): void {
    this.intentionalDisconnect = true;
    this.clearReconnectTimer();
    this.stopPingLoop();
    this.reconnectAttempt = 0;
    this.reconnectToken = null;
    this.interpolator.clear();
    if (this.ws) {
      try {
        this.ws.close(1000, 'client_disconnect');
      } catch {
        // Ignore close error
      }
      this.ws = null;
    }
    this.patchState({
      connectionState: 'disconnected',
      clientId: null,
      pingMs: 0,
      quality: 'offline',
      room: null,
      isSpectator: false,
      recentEmotes: [],
      latestSnapshot: null,
    });
  }

  public sendPing(): void {
    this.send({ type: 'ping', clientTime: Date.now() });
  }

  public createRoom(options?: {
    mode?: MultiplayerMode;
    targetScore?: number;
    playerName?: string;
    characterId?: string;
    mmr?: number;
  }): void {
    this.send({
      type: 'create_room',
      mode: options?.mode ?? '1v1',
      targetScore: options?.targetScore ?? 5,
      playerName: options?.playerName ?? this.desiredProfile.playerName,
      characterId: options?.characterId ?? this.desiredProfile.characterId,
      mmr: options?.mmr ?? this.desiredProfile.mmr,
    });
  }

  public joinRoom(
    roomCode: string,
    profile?: { playerName?: string; characterId?: string; mmr?: number }
  ): void {
    this.send({
      type: 'join_room',
      roomCode,
      playerName: profile?.playerName ?? this.desiredProfile.playerName,
      characterId: profile?.characterId ?? this.desiredProfile.characterId,
      mmr: profile?.mmr ?? this.desiredProfile.mmr,
    });
  }

  public joinSpectator(roomCode: string, playerName?: string): void {
    this.send({
      type: 'join_spectator',
      roomCode,
      playerName: playerName ?? this.desiredProfile.playerName,
    });
  }

  public quickMatch(options?: {
    mode?: MultiplayerMode;
    targetScore?: number;
    playerName?: string;
    characterId?: string;
    mmr?: number;
  }): void {
    this.send({
      type: 'quick_match',
      mode: options?.mode ?? '1v1',
      targetScore: options?.targetScore ?? 5,
      playerName: options?.playerName ?? this.desiredProfile.playerName,
      characterId: options?.characterId ?? this.desiredProfile.characterId,
      mmr: options?.mmr ?? this.desiredProfile.mmr,
    });
  }

  public requestRoomList(): void {
    this.send({ type: 'list_rooms' });
  }

  public requestLeaderboard(): void {
    this.send({ type: 'request_leaderboard' });
  }

  public sendEmote(emoteId: QuickEmoteId): void {
    this.send({ type: 'emote', emoteId });
  }

  public leaveRoom(): void {
    this.interpolator.clear();
    this.send({ type: 'leave_room' });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'set_ready', ready });
  }

  public selectSlot(seatIndex: number): void {
    this.send({ type: 'select_slot', seatIndex });
  }

  public selectCharacter(characterId: string): void {
    this.desiredProfile.characterId = characterId;
    this.send({ type: 'select_character', characterId });
  }

  public setSwitchSetting(enabled: boolean): void {
    this.send({ type: 'switch_setting', enabled });
  }

  public switchPlayer(epoch: number, role?: import('../types').PlayerRole): boolean {
    return this.send({ type: 'switch_player', epoch, role });
  }

  private lastEventTick = -1;

  public startMatch(allowSoloBot: boolean = false): void {
    this.send({ type: 'start_match', allowSoloBot });
  }

  public rematch(): void {
    this.interpolator.clear();
    this.send({ type: 'rematch' });
  }

  public sendInput(input: Omit<PlayerInputFrame, 'seq' | 'clientTime'>): number {
    this.inputSeq += 1;
    this.send({
      type: 'input',
      frame: {
        ...input,
        seq: this.inputSeq,
        clientTime: Date.now(),
      },
    });
    return this.inputSeq;
  }

  private send(msg: ClientMessage): boolean {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    try {
      this.ws.send(JSON.stringify(msg));
      return true;
    } catch {
      return false;
    }
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'welcome': {
        this.reconnectToken = msg.reconnectToken;
        this.patchState({
          clientId: msg.clientId,
          tickRateHz: msg.tickRateHz,
          snapshotRateHz: msg.snapshotRateHz,
          connectionState: 'connected',
          quality: classifyConnectionQuality(this.state.pingMs, true),
        });
        return;
      }

      case 'pong': {
        const rtt = Math.max(0, Math.min(2000, Date.now() - msg.clientTime));
        this.patchState({
          pingMs: Math.round(rtt),
          quality: classifyConnectionQuality(rtt, true),
        });
        return;
      }

      case 'room_state': {
        const isSpectator = Boolean(
          this.state.clientId &&
            !msg.room.seats.some((s) => s.clientId === this.state.clientId)
        );
        const changedRoom = this.state.room?.roomCode !== msg.room.roomCode;
        if (changedRoom || msg.room.status === 'lobby' || msg.room.status === 'countdown') {
          this.interpolator.clear();
          this.lastEventTick = -1;
          this.state.latestSnapshot = null;
        }
        this.patchState({
          room: msg.room,
          isSpectator,
          recentEmotes: changedRoom ? [] : this.state.recentEmotes,
        });
        return;
      }

      case 'room_list': {
        this.patchState({ publicRooms: msg.rooms });
        return;
      }

      case 'room_left': {
        this.interpolator.clear();
        this.patchState({
          room: null,
          isSpectator: false,
          recentEmotes: [],
          latestSnapshot: null,
        });
        return;
      }

      case 'room_emote': {
        const nextRecent = [...this.state.recentEmotes, msg.emote].slice(-8);
        this.patchState({ recentEmotes: nextRecent });
        for (const listener of this.emoteListeners) {
          listener(msg.emote);
        }
        return;
      }

      case 'leaderboard': {
        this.patchState({
          seasonName: msg.seasonName,
          leaderboard: msg.entries,
        });
        return;
      }

      case 'match_snapshot': {
        if (msg.snapshot.roomCode !== this.state.room?.roomCode ||
            msg.snapshot.tick < (this.state.latestSnapshot?.tick ?? -1)) return;
        this.interpolator.push(msg.snapshot, Date.now());
        this.patchState({ latestSnapshot: msg.snapshot });
        return;
      }

      case 'match_events': {
        if (msg.roomCode !== this.state.room?.roomCode) return;
        // The room sends a single ordered batch per simulation step. Preserve siblings.
        const fresh = msg.events.filter(ev => ev.tick > this.lastEventTick);
        if (fresh.length > 0) {
          this.lastEventTick = Math.max(...fresh.map(ev => ev.tick));
          for (const listener of this.eventListeners) {
            listener(fresh);
          }
        }
        return;
      }

      case 'error': {
        const err = { code: msg.code, message: msg.message };
        if (msg.code === 'RECONNECT_DENIED') {
          this.reconnectToken = null;
        }
        this.patchState({ lastError: err });
        for (const listener of this.errorListeners) {
          listener(err);
        }
        return;
      }
    }
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = setInterval(() => {
      this.sendPing();
    }, PING_INTERVAL_MS);
  }

  private stopPingLoop(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  private scheduleReconnect(): void {
    if (this.reconnectAttempt >= RECONNECT_DELAYS_MS.length) {
      this.patchState({
        connectionState: 'disconnected',
        quality: 'offline',
        lastError: {
          code: 'RECONNECT_EXHAUSTED',
          message: 'Mất kết nối tới máy chủ nhiều lần. Vui lòng thử kết nối lại.',
        },
      });
      return;
    }
    const delay = RECONNECT_DELAYS_MS[this.reconnectAttempt];
    this.reconnectAttempt += 1;
    this.patchState({
      connectionState: 'reconnecting',
      quality: 'offline',
    });
    this.clearReconnectTimer();
    this.reconnectTimer = setTimeout(() => {
      this.reconnectTimer = null;
      this.connect();
    }, delay);
  }

  private clearReconnectTimer(): void {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private patchState(patch: Partial<MultiplayerClientState>): void {
    this.state = { ...this.state, ...patch };
    const snap = this.getState();
    for (const listener of this.stateListeners) {
      listener(snap);
    }
  }
}
