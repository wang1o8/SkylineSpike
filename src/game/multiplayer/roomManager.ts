import crypto from 'node:crypto';
import { CONFIG } from '../config.ts';
import {
  computeOnlineRankedDelta,
  getRankTierForMmr,
  INITIAL_ONLINE_MMR,
} from '../ranked.ts';
import type { PlayerRole, TeamSide } from '../types.ts';
import { AuthoritativeVolleyballSim } from './authoritativeSim.ts';
import {
  getMaxHumansPerTeam,
  ONLINE_SEASON_NAME,
  parseClientMessage,
  sanitizeCharacterId,
  sanitizeEmoteId,
  sanitizeInitialMmr,
  sanitizeMultiplayerMode,
  sanitizePlayerName,
  sanitizeTargetScore,
  type ClientMessage,
  type LeaderboardEntry,
  type MultiplayerMode,
  type PublicRoomSummary,
  type QuickEmoteId,
  type RoomSeatState,
  type RoomSnapshot,
  type RoomStatus,
  type ServerMessage,
} from './protocol.ts';

// Server-side Multiplayer Room Manager & Connection Lifecycle Controller.
// Handles room isolation, seat assignment (1v1/2v2/3v3), spectators, quick emotes,
// authoritative seasonal leaderboard, cryptographic reconnect tokens,
// rate limiting, stale-room cleanup, and 60Hz authoritative simulation + 20Hz snapshot broadcast.

export const SERVER_TICK_RATE_HZ = 60;
export const SERVER_SNAPSHOT_RATE_HZ = 30;
const SNAPSHOT_EVERY_N_TICKS = Math.max(1, Math.round(SERVER_TICK_RATE_HZ / SERVER_SNAPSHOT_RATE_HZ));
const MAX_CONCURRENT_ROOMS = 50;
const MAX_SPECTATORS_PER_ROOM = 12;
const EMOTE_COOLDOWN_MS = 1200;
const RECONNECT_GRACE_MS = 30_000;
const IDLE_ROOM_TIMEOUT_MS = 10 * 60_000;
const RATE_LIMIT_WINDOW_MS = 1000;
const RATE_LIMIT_MAX_MSGS = 140; // Allows 60Hz inputs + pings + UI actions with safety ceiling

const SEAT_ROLES: readonly PlayerRole[] = ['WS', 'S', 'MB', 'WS', 'S', 'MB'];
const DEFAULT_LEFT_CHARS = ['hana', 'mio', 'rin'] as const;
const DEFAULT_RIGHT_CHARS = ['sora', 'yuki', 'kuroe'] as const;
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export type SendMessageFn = (msg: ServerMessage) => void;

interface ClientSession {
  clientId: string;
  reconnectToken: string;
  playerName: string;
  characterId: string;
  mmr: number;
  roomCode: string | null;
  isSpectator: boolean;
  connected: boolean;
  disconnectedAt: number | null;
  pingMs: number;
  send: SendMessageFn | null;
  msgWindowStart: number;
  msgWindowCount: number;
  lastEmoteAt: number;
}

interface ManagedRoom {
  roomCode: string;
  mode: MultiplayerMode;
  status: RoomStatus;
  hostClientId: string | null;
  allowCharacterSwitch: boolean;
  targetScore: number;
  countdownSec: number;
  createdAt: number;
  lastActivityAt: number;
  seats: RoomSeatState[];
  spectators: Set<string>;
  sim: AuthoritativeVolleyballSim | null;
}

export interface MultiplayerServerStats {
  tickRateHz: number;
  snapshotRateHz: number;
  activeRooms: number;
  playingRooms: number;
  onlineClients: number;
  supportedModes: MultiplayerMode[];
}

function timingSafeTokenEquals(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createInitialSeats(): RoomSeatState[] {
  const seats: RoomSeatState[] = [];
  for (let i = 0; i < 6; i++) {
    const team: TeamSide = i < 3 ? 'left' : 'right';
    const role = SEAT_ROLES[i];
    const defaultChar = team === 'left' ? DEFAULT_LEFT_CHARS[i] : DEFAULT_RIGHT_CHARS[i - 3];
    seats.push({
      seatIndex: i,
      team,
      role,
      isAi: true,
      clientId: null,
      playerName: `AI ${role}`,
      characterId: defaultChar,
      ready: true,
      connected: true,
      pingMs: 0,
    });
  }
  return seats;
}

export class MultiplayerRoomManager {
  private sessions: Map<string, ClientSession> = new Map();
  private rooms: Map<string, ManagedRoom> = new Map();
  private leaderboard: Map<string, LeaderboardEntry> = new Map();
  private countdownDurationSec: number;
  private reconnectGraceMs: number;

  constructor(options?: { countdownDurationSec?: number; reconnectGraceMs?: number }) {
    this.countdownDurationSec = options?.countdownDurationSec ?? 2.0;
    this.reconnectGraceMs = options?.reconnectGraceMs ?? RECONNECT_GRACE_MS;
  }

  public getSeasonName(): string {
    return ONLINE_SEASON_NAME;
  }

  public getLeaderboard(limit: number = 25): LeaderboardEntry[] {
    const entries = Array.from(this.leaderboard.values());
    entries.sort((a, b) => {
      if (b.mmr !== a.mmr) return b.mmr - a.mmr;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.lastPlayedAt - a.lastPlayedAt;
    });
    return entries.slice(0, Math.max(1, Math.min(50, limit))).map((e) => ({ ...e }));
  }

  public getStats(): MultiplayerServerStats {
    let onlineClients = 0;
    for (const s of this.sessions.values()) {
      if (s.connected) onlineClients += 1;
    }
    let playingRooms = 0;
    for (const r of this.rooms.values()) {
      if (r.status === 'playing' || r.status === 'countdown') playingRooms += 1;
    }
    return {
      tickRateHz: SERVER_TICK_RATE_HZ,
      snapshotRateHz: SERVER_SNAPSHOT_RATE_HZ,
      activeRooms: this.rooms.size,
      playingRooms,
      onlineClients,
      supportedModes: ['1v1', '2v2', '3v3'],
    };
  }

  public getRoomSnapshot(roomCode: string): RoomSnapshot | null {
    const room = this.rooms.get(roomCode);
    return room ? this.toRoomSnapshot(room) : null;
  }

  public getPublicRoomList(): PublicRoomSummary[] {
    const list: PublicRoomSummary[] = [];
    for (const room of this.rooms.values()) {
      const humanSeats = room.seats.filter((s) => !s.isAi && s.clientId !== null);
      if (humanSeats.length === 0) continue;
      const hostSeat = room.seats.find((s) => s.clientId === room.hostClientId) ?? humanSeats[0];
      list.push({
        roomCode: room.roomCode,
        mode: room.mode,
        status: room.status,
        targetScore: room.targetScore,
        humanCount: humanSeats.length,
        maxHumans: getMaxHumansPerTeam(room.mode) * 2,
        spectatorCount: room.spectators.size,
        hostName: hostSeat?.playerName ?? 'Chủ phòng',
      });
    }
    const statusPriority = (st: RoomStatus): number => {
      if (st === 'lobby') return 0;
      if (st === 'playing') return 1;
      if (st === 'countdown') return 2;
      return 3;
    };
    list.sort((a, b) => {
      const pa = statusPriority(a.status);
      const pb = statusPriority(b.status);
      if (pa !== pb) return pa - pb;
      return b.humanCount - a.humanCount;
    });
    return list.slice(0, 20);
  }

  public registerClient(send: SendMessageFn, nowMs: number = Date.now()): string {
    const clientId = `cl_${crypto.randomBytes(6).toString('hex')}`;
    const reconnectToken = crypto.randomBytes(16).toString('hex');
    const session: ClientSession = {
      clientId,
      reconnectToken,
      playerName: `Cầu thủ ${clientId.slice(-4).toUpperCase()}`,
      characterId: 'hana',
      mmr: INITIAL_ONLINE_MMR,
      roomCode: null,
      isSpectator: false,
      connected: true,
      disconnectedAt: null,
      pingMs: 0,
      send,
      msgWindowStart: nowMs,
      msgWindowCount: 0,
      lastEmoteAt: 0,
    };
    this.sessions.set(clientId, session);

    this.safeSend(session, {
      type: 'welcome',
      clientId,
      reconnectToken,
      serverTime: nowMs,
      tickRateHz: SERVER_TICK_RATE_HZ,
      snapshotRateHz: SERVER_SNAPSHOT_RATE_HZ,
    });
    return clientId;
  }

  public handleRawMessage(clientId: string, rawText: string, nowMs: number = Date.now()): string {
    const session = this.sessions.get(clientId);
    if (!session || !session.connected) return clientId;

    // Sliding-window rate limit protection
    if (nowMs - session.msgWindowStart >= RATE_LIMIT_WINDOW_MS) {
      session.msgWindowStart = nowMs;
      session.msgWindowCount = 0;
    }
    session.msgWindowCount += 1;
    if (session.msgWindowCount > RATE_LIMIT_MAX_MSGS) {
      this.safeSend(session, {
        type: 'error',
        code: 'RATE_LIMITED',
        message: 'Gửi quá nhiều gói tin, vui lòng chậm lại.',
      });
      return clientId;
    }

    const msg = parseClientMessage(rawText);
    if (!msg) {
      this.safeSend(session, {
        type: 'error',
        code: 'INVALID_MESSAGE',
        message: 'Dữ liệu gói tin không hợp lệ.',
      });
      return clientId;
    }
    return this.handleMessage(clientId, msg, nowMs);
  }

  public handleMessage(clientId: string, msg: ClientMessage, nowMs: number = Date.now()): string {
    const session = this.sessions.get(clientId);
    if (!session || !session.connected) return clientId;

    switch (msg.type) {
      case 'ping': {
        this.safeSend(session, {
          type: 'pong',
          clientTime: msg.clientTime,
          serverTime: nowMs,
        });
        const rtt = Math.max(0, Math.min(2000, nowMs - msg.clientTime));
        if (msg.clientTime > 0 && rtt < 2000) {
          session.pingMs = Math.round(rtt);
          this.updateSeatPing(session);
        }
        return clientId;
      }

      case 'hello': {
        if (msg.playerName) session.playerName = sanitizePlayerName(msg.playerName, session.playerName);
        if (msg.characterId) session.characterId = sanitizeCharacterId(msg.characterId, session.characterId);
        const safeMmr = sanitizeInitialMmr(msg.mmr);
        if (safeMmr !== undefined) session.mmr = safeMmr;
        return clientId;
      }

      case 'reconnect': {
        return this.handleReconnect(session, msg.clientId, msg.reconnectToken, nowMs);
      }

      case 'create_room': {
        if (msg.playerName) session.playerName = sanitizePlayerName(msg.playerName, session.playerName);
        if (msg.characterId) session.characterId = sanitizeCharacterId(msg.characterId, session.characterId);
        const safeMmr = sanitizeInitialMmr(msg.mmr);
        if (safeMmr !== undefined) session.mmr = safeMmr;
        this.createRoomForClient(
          session,
          sanitizeMultiplayerMode(msg.mode),
          sanitizeTargetScore(msg.targetScore),
          nowMs
        );
        return clientId;
      }

      case 'join_room': {
        if (msg.playerName) session.playerName = sanitizePlayerName(msg.playerName, session.playerName);
        if (msg.characterId) session.characterId = sanitizeCharacterId(msg.characterId, session.characterId);
        const safeMmr = sanitizeInitialMmr(msg.mmr);
        if (safeMmr !== undefined) session.mmr = safeMmr;
        this.joinRoomForClient(session, msg.roomCode, nowMs);
        return clientId;
      }

      case 'join_spectator': {
        if (msg.playerName) session.playerName = sanitizePlayerName(msg.playerName, session.playerName);
        this.joinSpectatorForClient(session, msg.roomCode, nowMs);
        return clientId;
      }

      case 'quick_match': {
        if (msg.playerName) session.playerName = sanitizePlayerName(msg.playerName, session.playerName);
        if (msg.characterId) session.characterId = sanitizeCharacterId(msg.characterId, session.characterId);
        const safeMmr = sanitizeInitialMmr(msg.mmr);
        if (safeMmr !== undefined) session.mmr = safeMmr;
        this.quickMatchForClient(
          session,
          sanitizeMultiplayerMode(msg.mode),
          sanitizeTargetScore(msg.targetScore),
          nowMs
        );
        return clientId;
      }

      case 'list_rooms': {
        this.safeSend(session, {
          type: 'room_list',
          rooms: this.getPublicRoomList(),
        });
        return clientId;
      }

      case 'request_leaderboard': {
        this.safeSend(session, {
          type: 'leaderboard',
          seasonName: ONLINE_SEASON_NAME,
          entries: this.getLeaderboard(25),
        });
        return clientId;
      }

      case 'leave_room': {
        this.leaveRoomForClient(session, true);
        return clientId;
      }

      case 'set_ready': {
        this.setClientReady(session, msg.ready, nowMs);
        return clientId;
      }

      case 'select_slot': {
        this.selectSeatForClient(session, msg.seatIndex, nowMs);
        return clientId;
      }

      case 'select_character': {
        this.selectCharacterForClient(session, msg.characterId, nowMs);
        return clientId;
      }

      case 'emote': {
        const cleanEmote = sanitizeEmoteId(msg.emoteId);
        if (cleanEmote) {
          this.handleEmote(session, cleanEmote, nowMs);
        }
        return clientId;
      }

      case 'switch_setting':
      case 'switch_player': {
        const room = session.roomCode && this.rooms.get(session.roomCode);
        if (!room || session.isSpectator) return clientId;
        if (msg.type === 'switch_setting') {
          if (room.status !== 'lobby' || room.hostClientId !== clientId) return clientId;
          room.allowCharacterSwitch = msg.enabled;
          this.broadcastRoomState(room);
        } else if (room.status === 'playing' && room.allowCharacterSwitch && room.sim) {
          if (room.sim.switchPlayer(session.clientId, msg.epoch, msg.role)) {
            this.broadcastToRoom(room, { type: 'match_snapshot', snapshot: room.sim.getSnapshot(nowMs) });
          }
        }
        return clientId;
      }

      case 'start_match': {
        this.startMatchForRoom(session, nowMs, Boolean(msg.allowSoloBot));
        return clientId;
      }

      case 'rematch': {
        this.rematchForRoom(session, nowMs);
        return clientId;
      }

      case 'input': {
        // Spectators are strictly read-only and cannot inject simulation inputs
        if (!session.roomCode || session.isSpectator) return clientId;
        const room = this.rooms.get(session.roomCode);
        if (!room || room.status !== 'playing' || !room.sim) return clientId;
        room.lastActivityAt = nowMs;
        room.sim.submitInput(session.clientId, msg.frame);
        return clientId;
      }
    }
    return clientId;
  }

  /**
   * Handles unexpected socket close. Keeps the player's seat reserved for RECONNECT_GRACE_MS
   * (with temporary AI assistance if a match is in progress) so reconnection is seamless.
   * Spectators are removed immediately without holding a seat.
   */
  public handleDisconnect(
    clientId: string,
    nowMs: number = Date.now(),
    expectedSend?: SendMessageFn
  ): void {
    const session = this.sessions.get(clientId);
    if (!session) return;
    // Ignore stale socket close if a newer socket has already taken over this session via reconnect
    if (expectedSend && session.send !== expectedSend) return;

    session.connected = false;
    session.send = null;
    session.disconnectedAt = nowMs;

    if (!session.roomCode) {
      this.sessions.delete(clientId);
      return;
    }

    const room = this.rooms.get(session.roomCode);
    if (!room) {
      session.roomCode = null;
      session.isSpectator = false;
      this.sessions.delete(clientId);
      return;
    }

    if (session.isSpectator || room.spectators.has(clientId)) {
      room.spectators.delete(clientId);
      session.roomCode = null;
      session.isSpectator = false;
      this.sessions.delete(clientId);
      this.broadcastRoomState(room);
      return;
    }

    const seat = room.seats.find((s) => s.clientId === clientId);
    if (seat) {
      seat.connected = false;
      if (room.sim) {
        room.sim.syncSeats(room.seats);
      }
    }

    // Reassign host if another connected human is in the room
    if (room.hostClientId === clientId) {
      const nextHost = room.seats.find((s) => !s.isAi && s.connected && s.clientId !== null);
      if (nextHost) {
        room.hostClientId = nextHost.clientId;
      }
    }

    this.broadcastRoomState(room);
  }

  /**
   * Advances all active rooms by one fixed 60Hz step and sweeps expired disconnected seats/rooms.
   */
  public stepTick(dt: number = CONFIG.canvas.fixedDt, nowMs: number = Date.now()): void {
    // 1. Clean up expired disconnected sessions past grace window
    for (const [cid, session] of this.sessions.entries()) {
      if (!session.connected && session.disconnectedAt !== null) {
        if (nowMs - session.disconnectedAt >= this.reconnectGraceMs) {
          this.leaveRoomForClient(session, false);
          this.sessions.delete(cid);
        }
      }
    }

    // 2. Advance room countdowns & authoritative matches
    for (const [code, room] of this.rooms.entries()) {
      const hasAnyHuman = room.seats.some((s) => !s.isAi && s.clientId !== null);
      if (!hasAnyHuman || nowMs - room.lastActivityAt >= IDLE_ROOM_TIMEOUT_MS) {
        this.evictSpectators(room);
        this.rooms.delete(code);
        continue;
      }

      if (room.status === 'countdown') {
        room.countdownSec = Math.max(0, room.countdownSec - dt);
        if (room.countdownSec <= 0) {
          room.status = 'playing';
          room.sim = new AuthoritativeVolleyballSim(
            room.roomCode,
            room.seats,
            room.targetScore,
            'normal'
          );
          room.lastActivityAt = nowMs;
          this.broadcastRoomState(room);
          this.broadcastToRoom(room, {
            type: 'match_snapshot',
            snapshot: room.sim.getSnapshot(nowMs),
          });
        }
        continue;
      }

      if (room.status === 'playing' && room.sim) {
        room.sim.step(dt);
        const events = room.sim.drainEvents();
        if (events.length > 0) {
          this.broadcastToRoom(room, {
            type: 'match_events',
            roomCode: room.roomCode,
            events,
          });
        }

        const finished = room.sim.isFinished();
        if (finished || room.sim.tick % SNAPSHOT_EVERY_N_TICKS === 0) {
          this.broadcastToRoom(room, {
            type: 'match_snapshot',
            snapshot: room.sim.getSnapshot(nowMs),
          });
        }

        if (finished) {
          room.status = 'gameover';
          room.lastActivityAt = nowMs;
          this.recordCompletedMatchOnLeaderboard(room, nowMs);
          for (const seat of room.seats) {
            if (!seat.isAi) seat.ready = false;
          }
          this.broadcastRoomState(room);
          this.broadcastToRoom(room, {
            type: 'leaderboard',
            seasonName: ONLINE_SEASON_NAME,
            entries: this.getLeaderboard(25),
          });
        }
      }
    }
  }

  private handleReconnect(
    newSocketSession: ClientSession,
    targetClientId: string,
    providedToken: string,
    nowMs: number
  ): string {
    const oldSession = this.sessions.get(targetClientId);
    if (!oldSession || !timingSafeTokenEquals(oldSession.reconnectToken, providedToken)) {
      this.safeSend(newSocketSession, {
        type: 'error',
        code: 'RECONNECT_DENIED',
        message: 'Phiên kết nối lại không hợp lệ hoặc đã hết hạn.',
      });
      return newSocketSession.clientId;
    }

    // Transfer active socket callback to the verified returning session and remove temporary session
    const sendFn = newSocketSession.send;
    if (newSocketSession.clientId !== oldSession.clientId) {
      if (newSocketSession.roomCode) {
        this.leaveRoomForClient(newSocketSession, false);
      }
      this.sessions.delete(newSocketSession.clientId);
    }

    oldSession.send = sendFn;
    oldSession.connected = true;
    oldSession.disconnectedAt = null;
    oldSession.msgWindowStart = nowMs;
    oldSession.msgWindowCount = 0;

    this.safeSend(oldSession, {
      type: 'welcome',
      clientId: oldSession.clientId,
      reconnectToken: oldSession.reconnectToken,
      serverTime: nowMs,
      tickRateHz: SERVER_TICK_RATE_HZ,
      snapshotRateHz: SERVER_SNAPSHOT_RATE_HZ,
    });

    if (oldSession.roomCode) {
      const room = this.rooms.get(oldSession.roomCode);
      if (room) {
        const seat = room.seats.find((s) => s.clientId === oldSession.clientId);
        if (seat) {
          seat.connected = true;
          if (room.sim) {
            room.sim.syncSeats(room.seats);
          }
        }
        room.lastActivityAt = nowMs;
        this.broadcastRoomState(room);
        if (room.sim && (room.status === 'playing' || room.status === 'gameover')) {
          this.safeSend(oldSession, {
            type: 'match_snapshot',
            snapshot: room.sim.getSnapshot(nowMs),
          });
        }
      }
    }
    return oldSession.clientId;
  }

  private generateUniqueRoomCode(): string {
    for (let attempt = 0; attempt < 24; attempt++) {
      let code = '';
      const bytes = crypto.randomBytes(5);
      for (let i = 0; i < 5; i++) {
        code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
      }
      if (!this.rooms.has(code)) return code;
    }
    return `R${Date.now().toString(36).slice(-4).toUpperCase()}`;
  }

  private createRoomForClient(
    session: ClientSession,
    mode: MultiplayerMode,
    targetScore: number,
    nowMs: number
  ): void {
    if (this.rooms.size >= MAX_CONCURRENT_ROOMS) {
      this.safeSend(session, {
        type: 'error',
        code: 'SERVER_FULL',
        message: 'Máy chủ đang đầy phòng, vui lòng thử lại sau.',
      });
      return;
    }
    if (session.roomCode) {
      this.leaveRoomForClient(session, false);
    }

    const roomCode = this.generateUniqueRoomCode();
    const seats = createInitialSeats();
    seats[0] = {
      ...seats[0],
      isAi: false,
      clientId: session.clientId,
      playerName: session.playerName,
      characterId: session.characterId,
      ready: false,
      connected: true,
      pingMs: session.pingMs,
    };

    const room: ManagedRoom = {
      roomCode,
      mode,
      status: 'lobby',
      hostClientId: session.clientId,
      allowCharacterSwitch: true,
      targetScore,
      countdownSec: 0,
      createdAt: nowMs,
      lastActivityAt: nowMs,
      seats,
      spectators: new Set<string>(),
      sim: null,
    };
    this.rooms.set(roomCode, room);
    session.roomCode = roomCode;
    session.isSpectator = false;
    this.broadcastRoomState(room);
  }

  private findOpenSeat(room: ManagedRoom): RoomSeatState | null {
    const maxPerTeam = getMaxHumansPerTeam(room.mode);
    const leftHumans = room.seats.filter((s) => s.team === 'left' && !s.isAi).length;
    const rightHumans = room.seats.filter((s) => s.team === 'right' && !s.isAi).length;

    // Balance teams first: place joining player onto the team with fewer humans
    const preferredTeam: TeamSide = rightHumans <= leftHumans ? 'right' : 'left';
    const order: TeamSide[] = preferredTeam === 'right' ? ['right', 'left'] : ['left', 'right'];

    for (const team of order) {
      const curCount = team === 'left' ? leftHumans : rightHumans;
      if (curCount >= maxPerTeam) continue;
      const open = room.seats.find((s) => s.team === team && s.isAi);
      if (open) return open;
    }
    return null;
  }

  private quickMatchForClient(
    session: ClientSession,
    mode: MultiplayerMode,
    targetScore: number,
    nowMs: number
  ): void {
    // Search for an open lobby room matching mode with an available human seat
    let bestRoom: ManagedRoom | null = null;
    let bestHumans = -1;
    for (const room of this.rooms.values()) {
      if (room.status !== 'lobby' || room.mode !== mode) continue;
      if (room.roomCode === session.roomCode) continue;
      if (!this.findOpenSeat(room)) continue;
      const humans = room.seats.filter((s) => !s.isAi && s.connected).length;
      if (humans > bestHumans) {
        bestHumans = humans;
        bestRoom = room;
      }
    }
    if (bestRoom) {
      this.joinRoomForClient(session, bestRoom.roomCode, nowMs);
      return;
    }
    this.createRoomForClient(session, mode, targetScore, nowMs);
  }

  private joinRoomForClient(session: ClientSession, roomCode: string, nowMs: number): void {
    const room = this.rooms.get(roomCode);
    if (!room) {
      this.safeSend(session, {
        type: 'error',
        code: 'ROOM_NOT_FOUND',
        message: `Không tìm thấy phòng mã ${roomCode}.`,
      });
      return;
    }

    // Idempotent check: already seated in this room
    if (session.roomCode === roomCode && room.seats.some((s) => s.clientId === session.clientId)) {
      this.safeSend(session, { type: 'room_state', room: this.toRoomSnapshot(room) });
      return;
    }

    if (room.status !== 'lobby') {
      this.safeSend(session, {
        type: 'error',
        code: 'ROOM_IN_PROGRESS',
        message: 'Phòng này đang thi đấu, không thể tham gia lúc này.',
      });
      return;
    }

    const openSeat = this.findOpenSeat(room);
    if (!openSeat) {
      this.safeSend(session, {
        type: 'error',
        code: 'ROOM_FULL',
        message: `Phòng ${roomCode} đã đủ người cho chế độ ${room.mode}.`,
      });
      return;
    }

    if (session.roomCode) {
      this.leaveRoomForClient(session, false);
    }

    openSeat.isAi = false;
    openSeat.clientId = session.clientId;
    openSeat.playerName = session.playerName;
    openSeat.characterId = session.characterId;
    openSeat.ready = false;
    openSeat.connected = true;
    openSeat.pingMs = session.pingMs;

    session.roomCode = roomCode;
    session.isSpectator = false;
    room.lastActivityAt = nowMs;
    this.broadcastRoomState(room);
  }

  private joinSpectatorForClient(session: ClientSession, roomCode: string, nowMs: number): void {
    const room = this.rooms.get(roomCode);
    if (!room) {
      this.safeSend(session, {
        type: 'error',
        code: 'ROOM_NOT_FOUND',
        message: `Không tìm thấy phòng mã ${roomCode}.`,
      });
      return;
    }

    if (session.roomCode === roomCode && room.seats.some((s) => s.clientId === session.clientId)) {
      this.safeSend(session, {
        type: 'error',
        code: 'ALREADY_SEATED',
        message: 'Bạn đang là cầu thủ trong phòng này.',
      });
      return;
    }

    if (session.roomCode === roomCode && room.spectators.has(session.clientId)) {
      this.safeSend(session, { type: 'room_state', room: this.toRoomSnapshot(room) });
      if (room.sim && (room.status === 'playing' || room.status === 'gameover')) {
        this.safeSend(session, {
          type: 'match_snapshot',
          snapshot: room.sim.getSnapshot(nowMs),
        });
      }
      return;
    }

    if (room.spectators.size >= MAX_SPECTATORS_PER_ROOM) {
      this.safeSend(session, {
        type: 'error',
        code: 'SPECTATORS_FULL',
        message: `Khán đài phòng ${roomCode} đã đầy (${MAX_SPECTATORS_PER_ROOM} khán giả).`,
      });
      return;
    }

    if (session.roomCode) {
      this.leaveRoomForClient(session, false);
    }

    room.spectators.add(session.clientId);
    session.roomCode = roomCode;
    session.isSpectator = true;
    room.lastActivityAt = nowMs;

    this.broadcastRoomState(room);
    if (room.sim && (room.status === 'playing' || room.status === 'gameover')) {
      this.safeSend(session, {
        type: 'match_snapshot',
        snapshot: room.sim.getSnapshot(nowMs),
      });
    }
  }

  private handleEmote(session: ClientSession, emoteId: QuickEmoteId, nowMs: number): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room) return;

    if (nowMs - session.lastEmoteAt < EMOTE_COOLDOWN_MS) {
      this.safeSend(session, {
        type: 'error',
        code: 'EMOTE_COOLDOWN',
        message: 'Chờ một chút trước khi gửi biểu cảm tiếp.',
      });
      return;
    }

    session.lastEmoteAt = nowMs;
    room.lastActivityAt = nowMs;
    const seat = room.seats.find((s) => s.clientId === session.clientId);
    this.broadcastToRoom(room, {
      type: 'room_emote',
      emote: {
        roomCode: room.roomCode,
        seatIndex: seat ? seat.seatIndex : null,
        clientId: session.clientId,
        playerName: seat ? seat.playerName : session.playerName,
        characterId: seat ? seat.characterId : session.characterId,
        emoteId,
        sentAt: nowMs,
      },
    });
  }

  private recordCompletedMatchOnLeaderboard(room: ManagedRoom, nowMs: number): void {
    if (!room.sim) return;
    const snap = room.sim.getSnapshot(nowMs);
    if (!snap.winner) return;

    const leftHumans = room.seats.filter((s) => s.team === 'left' && !s.isAi && s.clientId !== null);
    const rightHumans = room.seats.filter((s) => s.team === 'right' && !s.isAi && s.clientId !== null);
    const isPvpHumanMatch = leftHumans.length > 0 && rightHumans.length > 0;

    const avgTeamMmr = (seats: RoomSeatState[]): number => {
      if (seats.length === 0) return INITIAL_ONLINE_MMR;
      let sum = 0;
      for (const s of seats) {
        const sess = s.clientId ? this.sessions.get(s.clientId) : undefined;
        sum += sess?.mmr ?? INITIAL_ONLINE_MMR;
      }
      return Math.round(sum / seats.length);
    };

    const leftAvgMmr = avgTeamMmr(leftHumans);
    const rightAvgMmr = avgTeamMmr(rightHumans);
    const scoreMargin = Math.abs(snap.leftScore - snap.rightScore);

    for (const seat of room.seats) {
      if (seat.isAi || !seat.clientId) continue;
      const sess = this.sessions.get(seat.clientId);
      const won = seat.team === snap.winner;
      const opponentMmr = seat.team === 'left' ? rightAvgMmr : leftAvgMmr;
      const playerKey = seat.playerName.trim().toLowerCase() || seat.clientId;
      const existing = this.leaderboard.get(playerKey);
      const baseMmr = existing ? existing.mmr : (sess?.mmr ?? INITIAL_ONLINE_MMR);
      const currentStreak = existing ? existing.winStreak : 0;

      const delta = computeOnlineRankedDelta({
        currentMmr: baseMmr,
        opponentMmr,
        won,
        currentWinStreak: currentStreak,
        scoreMargin,
        isPvpHumanMatch,
      });

      const nextStreak = won ? currentStreak + 1 : 0;
      const updated: LeaderboardEntry = {
        playerKey,
        playerName: seat.playerName,
        characterId: seat.characterId,
        mmr: delta.nextMmr,
        tierId: getRankTierForMmr(delta.nextMmr).id,
        wins: (existing?.wins ?? 0) + (won ? 1 : 0),
        losses: (existing?.losses ?? 0) + (won ? 0 : 1),
        winStreak: nextStreak,
        lastPlayedAt: nowMs,
      };
      this.leaderboard.set(playerKey, updated);
      if (sess) {
        sess.mmr = delta.nextMmr;
      }
    }
  }

  private evictSpectators(room: ManagedRoom): void {
    for (const specId of room.spectators) {
      const specSession = this.sessions.get(specId);
      if (specSession) {
        specSession.roomCode = null;
        specSession.isSpectator = false;
        this.safeSend(specSession, { type: 'room_left', roomCode: room.roomCode });
      }
    }
    room.spectators.clear();
  }

  private leaveRoomForClient(session: ClientSession, notifyClient: boolean): void {
    const code = session.roomCode;
    if (!code) return;
    session.roomCode = null;
    const wasSpectator = session.isSpectator;
    session.isSpectator = false;

    const room = this.rooms.get(code);
    if (!room) {
      if (notifyClient) this.safeSend(session, { type: 'room_left', roomCode: code });
      return;
    }

    if (wasSpectator || room.spectators.has(session.clientId)) {
      room.spectators.delete(session.clientId);
      if (notifyClient) {
        this.safeSend(session, { type: 'room_left', roomCode: code });
      }
      this.broadcastRoomState(room);
      return;
    }

    const seat = room.seats.find((s) => s.clientId === session.clientId);
    if (seat) {
      const defaultChar =
        seat.team === 'left'
          ? DEFAULT_LEFT_CHARS[seat.seatIndex]
          : DEFAULT_RIGHT_CHARS[seat.seatIndex - 3];
      seat.isAi = true;
      seat.clientId = null;
      seat.playerName = `AI ${seat.role}`;
      seat.characterId = defaultChar;
      seat.ready = true;
      seat.connected = true;
      seat.pingMs = 0;
    }

    if (notifyClient) {
      this.safeSend(session, { type: 'room_left', roomCode: code });
    }

    const remainingHuman = room.seats.find((s) => !s.isAi && s.clientId !== null);
    if (!remainingHuman) {
      this.evictSpectators(room);
      this.rooms.delete(code);
      return;
    }

    if (room.hostClientId === session.clientId) {
      room.hostClientId = remainingHuman.clientId;
    }
    if (room.sim) {
      room.sim.syncSeats(room.seats);
    }
    this.broadcastRoomState(room);
  }

  private setClientReady(session: ClientSession, ready: boolean, nowMs: number): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.status !== 'lobby') return;
    const seat = room.seats.find((s) => s.clientId === session.clientId);
    if (!seat) return;
    seat.ready = ready;
    room.lastActivityAt = nowMs;
    this.broadcastRoomState(room);
  }

  private selectSeatForClient(session: ClientSession, targetSeatIndex: number, nowMs: number): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.status !== 'lobby') return;

    const currentSeat = room.seats.find((s) => s.clientId === session.clientId);
    const targetSeat = room.seats[targetSeatIndex];
    if (!currentSeat || !targetSeat || currentSeat.seatIndex === targetSeat.seatIndex) return;
    if (!targetSeat.isAi) {
      this.safeSend(session, {
        type: 'error',
        code: 'SEAT_TAKEN',
        message: 'Vị trí này đã có người chơi khác chọn.',
      });
      return;
    }

    const maxPerTeam = getMaxHumansPerTeam(room.mode);
    if (targetSeat.team !== currentSeat.team) {
      const targetTeamHumans = room.seats.filter(
        (s) => s.team === targetSeat.team && !s.isAi
      ).length;
      if (targetTeamHumans >= maxPerTeam) {
        this.safeSend(session, {
          type: 'error',
          code: 'TEAM_FULL',
          message: `Đội ${targetSeat.team === 'left' ? 'Trái' : 'Phải'} đã đủ người cho chế độ ${room.mode}.`,
        });
        return;
      }
    }

    // Move human cleanly from currentSeat -> targetSeat and restore currentSeat to AI
    const prevDefaultChar =
      currentSeat.team === 'left'
        ? DEFAULT_LEFT_CHARS[currentSeat.seatIndex]
        : DEFAULT_RIGHT_CHARS[currentSeat.seatIndex - 3];

    targetSeat.isAi = false;
    targetSeat.clientId = session.clientId;
    targetSeat.playerName = session.playerName;
    targetSeat.characterId = session.characterId;
    targetSeat.ready = false;
    targetSeat.connected = true;
    targetSeat.pingMs = session.pingMs;

    currentSeat.isAi = true;
    currentSeat.clientId = null;
    currentSeat.playerName = `AI ${currentSeat.role}`;
    currentSeat.characterId = prevDefaultChar;
    currentSeat.ready = true;
    currentSeat.connected = true;
    currentSeat.pingMs = 0;

    room.lastActivityAt = nowMs;
    this.broadcastRoomState(room);
  }

  private selectCharacterForClient(session: ClientSession, characterId: string, nowMs: number): void {
    const cleanChar = sanitizeCharacterId(characterId, session.characterId);
    session.characterId = cleanChar;
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.status !== 'lobby') return;
    const seat = room.seats.find((s) => s.clientId === session.clientId);
    if (!seat) return;
    seat.characterId = cleanChar;
    room.lastActivityAt = nowMs;
    this.broadcastRoomState(room);
  }

  private startMatchForRoom(
    session: ClientSession,
    nowMs: number,
    allowSoloBot: boolean = false
  ): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.status !== 'lobby') return;
    if (room.hostClientId !== session.clientId) {
      this.safeSend(session, {
        type: 'error',
        code: 'HOST_ONLY',
        message: 'Chỉ chủ phòng mới có thể bắt đầu trận đấu.',
      });
      return;
    }

    const humanSeats = room.seats.filter((s) => !s.isAi && s.clientId !== null);
    if (!allowSoloBot && humanSeats.length < 2) {
      this.safeSend(session, {
        type: 'error',
        code: 'NEED_MORE_PLAYERS',
        message: 'Cần ít nhất 2 người chơi trong phòng để bắt đầu trận online.',
      });
      return;
    }
    const allReady = humanSeats.every((s) => s.ready || s.clientId === room.hostClientId);
    if (!allReady) {
      this.safeSend(session, {
        type: 'error',
        code: 'PLAYERS_NOT_READY',
        message: 'Tất cả người chơi cần nhấn Sẵn sàng trước khi bắt đầu.',
      });
      return;
    }

    room.status = 'countdown';
    room.countdownSec = this.countdownDurationSec;
    room.lastActivityAt = nowMs;
    this.broadcastRoomState(room);
  }

  private rematchForRoom(session: ClientSession, nowMs: number): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room || room.status !== 'gameover') return;
    if (room.hostClientId !== session.clientId) {
      this.safeSend(session, {
        type: 'error',
        code: 'HOST_ONLY',
        message: 'Chỉ chủ phòng mới có thể tạo tái đấu.',
      });
      return;
    }
    room.status = 'lobby';
    room.sim = null;
    room.countdownSec = 0;
    room.lastActivityAt = nowMs;
    for (const seat of room.seats) {
      if (!seat.isAi) seat.ready = false;
    }
    this.broadcastRoomState(room);
  }

  private updateSeatPing(session: ClientSession): void {
    if (!session.roomCode) return;
    const room = this.rooms.get(session.roomCode);
    if (!room) return;
    const seat = room.seats.find((s) => s.clientId === session.clientId);
    if (seat) seat.pingMs = session.pingMs;
  }

  private toRoomSnapshot(room: ManagedRoom): RoomSnapshot {
    return {
      roomCode: room.roomCode,
      mode: room.mode,
      status: room.status,
      hostClientId: room.hostClientId,
      allowCharacterSwitch: room.allowCharacterSwitch,
      targetScore: room.targetScore,
      countdownSec: Number(room.countdownSec.toFixed(1)),
      createdAt: room.createdAt,
      spectatorCount: room.spectators.size,
      seats: room.seats.map((s) => ({ ...s })),
    };
  }

  private broadcastRoomState(room: ManagedRoom): void {
    this.broadcastToRoom(room, {
      type: 'room_state',
      room: this.toRoomSnapshot(room),
    });
  }

  private broadcastToRoom(room: ManagedRoom, msg: ServerMessage): void {
    for (const seat of room.seats) {
      if (seat.isAi || !seat.clientId) continue;
      const session = this.sessions.get(seat.clientId);
      if (session && session.connected) {
        this.safeSend(session, msg);
      }
    }
    for (const specId of room.spectators) {
      const session = this.sessions.get(specId);
      if (session && session.connected) {
        this.safeSend(session, msg);
      }
    }
  }

  private safeSend(session: ClientSession, msg: ServerMessage): void {
    if (!session.send || !session.connected) return;
    try {
      session.send(msg);
    } catch {
      // Transport error will trigger socket close lifecycle
    }
  }
}
