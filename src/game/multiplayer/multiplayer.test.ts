import assert from 'node:assert/strict';
import http from 'node:http';
import test from 'node:test';
import { WebSocket } from 'ws';
import { attachMultiplayerWebSocket } from '../../../server';
import { CONFIG } from '../config';
import { DEFAULT_INTERPOLATION_DELAY_MS, SnapshotInterpolator } from './client';
import { LocalPlayerPredictor, resolveOnlineBaseCharacterId } from './prediction';
import {
  classifyConnectionQuality,
  createNetBallSnapshot,
  parseClientMessage,
  sanitizeInputFrame,
  sanitizePlayerName,
  sanitizeRoomCode,
  type NetMatchEvent,
  type NetMatchSnapshot,
  type ServerMessage,
} from './protocol';
import { MultiplayerRoomManager, SERVER_SNAPSHOT_RATE_HZ } from './roomManager';
import { AuthoritativeVolleyballSim } from './authoritativeSim';
import { CHARACTERS, getCharacterById } from '../characters';
import { createBallEntity } from '../physics';
import { createInitialRig } from '../rig';
import { resolveTouchFeedbackPlan } from '../touchFeedback';
import { cutoutUniforms, resolveBaseCharacterId } from '../cutoutUniforms';
import { resolveLinelessSpec } from '../lineless/registry';
import { resolveCharacterAppearance } from '../../data/characters';

// Helper wrapping a real ws.WebSocket client with an async message queue for deterministic tests
class TestWsClient {
  public readonly ws: WebSocket;
  public readonly messages: ServerMessage[] = [];
  private waiters: Array<{
    predicate: (msg: ServerMessage) => boolean;
    resolve: (msg: ServerMessage) => void;
    reject: (err: Error) => void;
    timer: ReturnType<typeof setTimeout>;
  }> = [];

  private constructor(ws: WebSocket) {
    this.ws = ws;
    ws.on('message', (data) => {
      const text = typeof data === 'string' ? data : data.toString('utf8');
      const parsed = JSON.parse(text) as ServerMessage;
      this.messages.push(parsed);
      for (let i = 0; i < this.waiters.length; i++) {
        const w = this.waiters[i];
        if (w.predicate(parsed)) {
          clearTimeout(w.timer);
          this.waiters.splice(i, 1);
          w.resolve(parsed);
          break;
        }
      }
    });
  }

  public static async connect(url: string): Promise<TestWsClient> {
    const ws = new WebSocket(url);
    const client = new TestWsClient(ws);
    await new Promise<void>((resolve, reject) => {
      ws.once('open', () => resolve());
      ws.once('error', (err) => reject(err));
    });
    return client;
  }

  public send(payload: unknown): void {
    this.ws.send(JSON.stringify(payload));
  }

  public waitFor<T extends ServerMessage>(
    predicate: (msg: ServerMessage) => msg is T,
    timeoutMs = 3000,
    startIndex = 0
  ): Promise<T> {
    for (let i = startIndex; i < this.messages.length; i++) {
      const m = this.messages[i];
      if (predicate(m)) return Promise.resolve(m);
    }
    return new Promise<T>((resolve, reject) => {
      const timer = setTimeout(() => {
        const idx = this.waiters.findIndex((w) => w.timer === timer);
        if (idx >= 0) this.waiters.splice(idx, 1);
        reject(new Error(`Timed out waiting for WebSocket message (${timeoutMs}ms)`));
      }, timeoutMs);
      this.waiters.push({
        predicate: predicate as (msg: ServerMessage) => boolean,
        resolve: resolve as (msg: ServerMessage) => void,
        reject,
        timer,
      });
    });
  }

  public async close(): Promise<void> {
    if (this.ws.readyState === WebSocket.CLOSED) return;
    await new Promise<void>((resolve) => {
      this.ws.once('close', () => resolve());
      this.ws.close();
    });
  }
}

function makeSampleSnapshot(overrides: Partial<NetMatchSnapshot> = {}): NetMatchSnapshot {
  return {
    roomCode: 'TEST1',
    tick: 1,
    serverTime: 1000,
    rallyPhase: 'rally',
    leftScore: 0,
    rightScore: 0,
    targetScore: 5,
    servingTeam: 'left',
    touchTeam: null,
    touchCount: 0,
    winner: null,
    lastProcessedSeqByClient: {},
    ball: {
      x: 400,
      y: 300,
      vx: 200,
      vy: -100,
      spin: 0,
      lastTouchTeam: 'left',
      inPlay: true,
    },
    players: [
      {
        seatIndex: 0,
        team: 'left',
        role: 'WS',
        characterId: 'hana',
        x: 240,
        y: 624,
        vx: 100,
        vy: 0,
        facing: 1,
        grounded: true,
        pose: 'run',
        stamina: 90,
        maxStamina: 100,
        skillCooldown: 0,
        skillActive: false,
        isHuman: true,
        clientId: 'cl_a',
      },
    ],
    ...overrides,
  };
}

test('Protocol sanitization strips unsafe characters and validates bounds strictly', () => {
  assert.equal(sanitizePlayerName('  <script>Hana</script>\n  '), 'scriptHana/script');
  assert.equal(sanitizePlayerName('   '), 'Cầu thủ');
  assert.equal(sanitizeRoomCode('ab-12!'), 'AB12');
  assert.equal(sanitizeRoomCode('x'), null);

  const clamped = sanitizeInputFrame({
    seq: 42.9,
    left: true,
    right: false,
    jump: 1,
    action: 0,
    skill: false,
    axisX: 99,
    axisY: -50,
    clientTime: 12345,
  });
  assert.ok(clamped);
  assert.equal(clamped.seq, 42);
  assert.equal(clamped.axisX, 1);
  assert.equal(clamped.axisY, -1);
  assert.equal(clamped.jump, true);

  assert.equal(sanitizeInputFrame({ seq: -1 }), null);
  assert.equal(parseClientMessage('not-json'), null);
  assert.equal(parseClientMessage(JSON.stringify({ type: 'select_slot', seatIndex: 99 })), null);
  assert.equal(parseClientMessage('x'.repeat(9000)), null);
  assert.equal(classifyConnectionQuality(30, true), 'excellent');
  assert.equal(classifyConnectionQuality(30, false), 'offline');
});

test('SnapshotInterpolator smoothly interpolates positions and snaps on serve phase resets', () => {
  const interp = new SnapshotInterpolator({ interpolationDelayMs: 50, maxExtrapolationMs: 80 });
  const snapA = makeSampleSnapshot({
    tick: 3,
    serverTime: 1000,
    ball: { x: 400, y: 300, vx: 200, vy: 0, spin: 0, lastTouchTeam: 'left', inPlay: true },
  });
  const snapB = makeSampleSnapshot({
    tick: 6,
    serverTime: 1050,
    ball: { x: 500, y: 200, vx: 200, vy: 0, spin: 0, lastTouchTeam: 'left', inPlay: true },
    players: [
      {
        ...snapA.players[0],
        x: 340,
      },
    ],
  });

  interp.push(snapA, 1000);
  interp.push(snapB, 1050);

  const mid = interp.sampleAtServerTime(1025);
  assert.ok(mid);
  assert.equal(Math.round(mid.ball.x), 450);
  assert.equal(Math.round(mid.ball.y), 250);
  assert.equal(Math.round(mid.players[0].x), 290);

  // Extrapolation is clamped to maxExtrapolationMs (80ms -> 0.08s * 200px/s = +16px)
  const extrap = interp.sampleAtServerTime(2000);
  assert.ok(extrap);
  assert.equal(Math.round(extrap.ball.x), 516);

  // Serve reset (phase change) should snap instead of interpolating ball backwards
  const snapReset = makeSampleSnapshot({
    tick: 9,
    serverTime: 1100,
    rallyPhase: 'serve_ready',
    ball: { x: 180, y: 540, vx: 0, vy: 0, spin: 0, lastTouchTeam: null, inPlay: false },
  });
  interp.push(snapReset, 1100);
  const duringReset = interp.sampleAtServerTime(1075);
  assert.ok(duringReset);
  assert.equal(duringReset.ball.x, 180);
  assert.equal(duringReset.ball.y, 540);
});

test('MultiplayerRoomManager balances 2v2 teams, enforces cap, and transfers host on leave', () => {
  const manager = new MultiplayerRoomManager();
  const inbox = new Map<string, ServerMessage[]>();
  const register = () => {
    const msgs: ServerMessage[] = [];
    const id = manager.registerClient((m) => msgs.push(m));
    inbox.set(id, msgs);
    return id;
  };

  const c1 = register();
  const c2 = register();
  const c3 = register();
  const c4 = register();
  const c5 = register();

  manager.handleMessage(c1, { type: 'create_room', mode: '2v2', targetScore: 5, playerName: 'P1' });
  const c1RoomMsg = inbox.get(c1)!.find((m) => m.type === 'room_state');
  assert.ok(c1RoomMsg && c1RoomMsg.type === 'room_state');
  const code = c1RoomMsg.room.roomCode;

  manager.handleMessage(c2, { type: 'join_room', roomCode: code, playerName: 'P2' });
  manager.handleMessage(c3, { type: 'join_room', roomCode: code, playerName: 'P3' });
  manager.handleMessage(c4, { type: 'join_room', roomCode: code, playerName: 'P4' });
  manager.handleMessage(c5, { type: 'join_room', roomCode: code, playerName: 'P5' });

  const roomSnap = manager.getRoomSnapshot(code);
  assert.ok(roomSnap);
  assert.equal(roomSnap.seats.filter((s) => s.team === 'left' && !s.isAi).length, 2);
  assert.equal(roomSnap.seats.filter((s) => s.team === 'right' && !s.isAi).length, 2);

  // 5th client should receive ROOM_FULL
  const c5Err = inbox.get(c5)!.find((m) => m.type === 'error');
  assert.ok(c5Err && c5Err.type === 'error' && c5Err.code === 'ROOM_FULL');

  // Host leaves -> host transfers cleanly to another human
  manager.handleMessage(c1, { type: 'leave_room' });
  const afterLeave = manager.getRoomSnapshot(code);
  assert.ok(afterLeave);
  assert.notEqual(afterLeave.hostClientId, c1);
  assert.ok(afterLeave.hostClientId !== null);
});

test('Real 2-client WebSocket end-to-end authoritative match, disconnect/reconnect, and completion', async () => {
  const server = http.createServer();
  const { wss, roomManager, stopTimers } = attachMultiplayerWebSocket(server, {
    countdownDurationSec: 0.05,
    reconnectGraceMs: 10_000,
    enableTickLoop: false, // Step simulation deterministically in test
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  assert.ok(address && typeof address === 'object');
  const wsUrl = `ws://127.0.0.1:${address.port}/ws/multiplayer`;

  const clientsToClose: TestWsClient[] = [];
  try {
    // 1. Connect 2 real WebSocket clients and verify welcome handshake + ping/pong
    const clientA = await TestWsClient.connect(wsUrl);
    const clientB = await TestWsClient.connect(wsUrl);
    clientsToClose.push(clientA, clientB);

    const welcomeA = await clientA.waitFor((m): m is Extract<ServerMessage, { type: 'welcome' }> => m.type === 'welcome');
    const welcomeB = await clientB.waitFor((m): m is Extract<ServerMessage, { type: 'welcome' }> => m.type === 'welcome');
    assert.notEqual(welcomeA.clientId, welcomeB.clientId);
    assert.equal(welcomeA.tickRateHz, 60);
    assert.equal(welcomeA.snapshotRateHz, 30);

    clientA.send({ type: 'ping', clientTime: Date.now() });
    const pongA = await clientA.waitFor((m): m is Extract<ServerMessage, { type: 'pong' }> => m.type === 'pong');
    assert.ok(pongA.serverTime > 0);

    // 2. Host creates 1v1 room (targetScore = 3), Client B joins & readies up
    clientA.send({ type: 'create_room', mode: '1v1', targetScore: 3, playerName: 'HanaHost', characterId: 'hana' });
    const createdState = await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> => m.type === 'room_state'
    );
    const roomCode = createdState.room.roomCode;
    assert.equal(createdState.room.status, 'lobby');

    clientB.send({ type: 'join_room', roomCode, playerName: 'SoraGuest', characterId: 'sora' });
    const joinedB = await clientB.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' && m.room.seats.filter((s) => !s.isAi).length === 2
    );
    const seatA = joinedB.room.seats.find((s) => s.clientId === welcomeA.clientId);
    const seatB = joinedB.room.seats.find((s) => s.clientId === welcomeB.clientId);
    assert.ok(seatA && seatB);
    assert.equal(seatA.team, 'left');
    assert.equal(seatB.team, 'right');

    clientB.send({ type: 'set_ready', ready: true });
    await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' &&
        Boolean(m.room.seats.find((s) => s.clientId === welcomeB.clientId)?.ready)
    );

    // 3. Start match and advance through countdown into active authoritative simulation
    clientA.send({ type: 'start_match' });
    await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' && m.room.status === 'countdown'
    );

    let simClock = Date.now();
    const stepTicks = (count: number) => {
      for (let i = 0; i < count; i++) {
        simClock += Math.round(CONFIG.canvas.fixedDt * 1000);
        roomManager.stepTick(CONFIG.canvas.fixedDt, simClock);
      }
    };

    stepTicks(10); // Crosses 0.05s countdown -> playing + initial snapshots

    const playingA = await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' && m.room.status === 'playing'
    );
    assert.equal(playingA.room.status, 'playing');

    // 4. Both clients send real PlayerInputFrames (serve + movement) and verify synchronized snapshots
    for (let seq = 1; seq <= 6; seq++) {
      clientA.send({
        type: 'input',
        frame: {
          seq,
          left: false,
          right: true,
          jump: false,
          action: seq === 2,
          skill: false,
          axisX: 1,
          axisY: 0,
          clientTime: simClock,
        },
      });
      clientB.send({
        type: 'input',
        frame: {
          seq,
          left: true,
          right: false,
          jump: false,
          action: false,
          skill: false,
          axisX: -1,
          axisY: 0,
          clientTime: simClock,
        },
      });
    }
    // Wait briefly for OS loopback socket delivery, then step simulation ticks
    await new Promise((r) => setTimeout(r, 40));
    stepTicks(24);

    const syncedSnapA = await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'match_snapshot' }> =>
        m.type === 'match_snapshot' &&
        (m.snapshot.lastProcessedSeqByClient[welcomeA.clientId] ?? 0) >= 6 &&
        (m.snapshot.lastProcessedSeqByClient[welcomeB.clientId] ?? 0) >= 6
    );
    const syncedSnapB = await clientB.waitFor(
      (m): m is Extract<ServerMessage, { type: 'match_snapshot' }> =>
        m.type === 'match_snapshot' && m.snapshot.tick === syncedSnapA.snapshot.tick
    );

    assert.equal(syncedSnapA.snapshot.ball.x, syncedSnapB.snapshot.ball.x);
    assert.equal(syncedSnapA.snapshot.ball.y, syncedSnapB.snapshot.ball.y);
    assert.equal(syncedSnapA.snapshot.players.length, 6);

    // 5. Mid-match disconnect & token-authenticated reconnect
    const aIdxBeforeDrop = clientA.messages.length;
    await clientB.close();
    await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' &&
        m.room.seats.find((s) => s.clientId === welcomeB.clientId)?.connected === false,
      3000,
      aIdxBeforeDrop
    );

    // Verify forged reconnect token is rejected
    const intruder = await TestWsClient.connect(wsUrl);
    clientsToClose.push(intruder);
    await intruder.waitFor((m): m is Extract<ServerMessage, { type: 'welcome' }> => m.type === 'welcome');
    intruder.send({
      type: 'reconnect',
      clientId: welcomeB.clientId,
      reconnectToken: 'forged_invalid_token_1234',
      roomCode,
    });
    const denied = await intruder.waitFor(
      (m): m is Extract<ServerMessage, { type: 'error' }> =>
        m.type === 'error' && m.code === 'RECONNECT_DENIED'
    );
    assert.equal(denied.code, 'RECONNECT_DENIED');

    // Verify legitimate reconnect restores seat, syncs snapshot, and accepts new input frames
    const clientB2 = await TestWsClient.connect(wsUrl);
    clientsToClose.push(clientB2);
    const tempWelcome = await clientB2.waitFor(
      (m): m is Extract<ServerMessage, { type: 'welcome' }> => m.type === 'welcome'
    );
    assert.notEqual(tempWelcome.clientId, welcomeB.clientId);

    const b2Idx = clientB2.messages.length;
    clientB2.send({
      type: 'reconnect',
      clientId: welcomeB.clientId,
      reconnectToken: welcomeB.reconnectToken,
      roomCode,
    });
    const restoredWelcome = await clientB2.waitFor(
      (m): m is Extract<ServerMessage, { type: 'welcome' }> =>
        m.type === 'welcome' && m.clientId === welcomeB.clientId,
      3000,
      b2Idx
    );
    assert.equal(restoredWelcome.clientId, welcomeB.clientId);

    const restoredRoom = await clientB2.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' &&
        m.room.seats.find((s) => s.clientId === welcomeB.clientId)?.connected === true
    );
    assert.equal(restoredRoom.room.status, 'playing');

    // Send post-reconnect input frame to verify ws.clientId remapped cleanly on the server
    clientB2.send({
      type: 'input',
      frame: {
        seq: 50,
        left: false,
        right: true,
        jump: false,
        action: false,
        skill: false,
        axisX: 1,
        axisY: 0,
        clientTime: simClock,
      },
    });
    await new Promise((r) => setTimeout(r, 30));
    stepTicks(6);

    const postReconnectSnap = await clientB2.waitFor(
      (m): m is Extract<ServerMessage, { type: 'match_snapshot' }> =>
        m.type === 'match_snapshot' &&
        (m.snapshot.lastProcessedSeqByClient[welcomeB.clientId] ?? 0) >= 50
    );
    assert.equal(postReconnectSnap.snapshot.lastProcessedSeqByClient[welcomeB.clientId], 50);

    // 6. Run authoritative simulation to full match completion (first to 3 points)
    let safetySteps = 0;
    while (roomManager.getRoomSnapshot(roomCode)?.status === 'playing' && safetySteps < 60 * 120) {
      stepTicks(30);
      safetySteps += 30;
    }

    const finalRoomA = await clientA.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' && m.room.status === 'gameover'
    );
    const finalRoomB = await clientB2.waitFor(
      (m): m is Extract<ServerMessage, { type: 'room_state' }> =>
        m.type === 'room_state' && m.room.status === 'gameover'
    );
    assert.equal(finalRoomA.room.status, 'gameover');
    assert.equal(finalRoomB.room.status, 'gameover');

    const matchEndEvents: NetMatchEvent[] = [];
    for (const m of clientA.messages) {
      if (m.type === 'match_events') {
        matchEndEvents.push(...m.events.filter((e) => e.kind === 'match_end'));
      }
    }
    assert.equal(matchEndEvents.length, 1);
  } finally {
    for (const c of clientsToClose) {
      await c.close();
    }
    stopTimers();
    for (const ws of wss.clients) {
      ws.terminate();
    }
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('Phase 11: quick_match auto-pairs clients, list_rooms exposes open lobbies, allowSoloBot starts & rematches cleanly', () => {
  let now = Date.now();
  const rm = new MultiplayerRoomManager({ countdownDurationSec: 0.25 });
  const inbox = new Map<string, ServerMessage[]>();

  const register = () => {
    const msgs: ServerMessage[] = [];
    const clientId = rm.registerClient((m: ServerMessage) => msgs.push(m));
    inbox.set(clientId, msgs);
    return clientId;
  };

  // 1. Two players hit quick_match for 2v2 -> automatically placed into the same room on opposing teams
  const p1 = register();
  const p2 = register();
  const observer = register();

  rm.handleMessage(p1, {
    type: 'quick_match',
    mode: '2v2',
    targetScore: 5,
    playerName: 'Hana_QM',
    characterId: 'hana',
  });
  const p1RoomMsg = inbox
    .get(p1)!
    .find((m): m is Extract<ServerMessage, { type: 'room_state' }> => m.type === 'room_state');
  assert.ok(p1RoomMsg);
  assert.equal(p1RoomMsg.room.mode, '2v2');

  // Observer requests room_list -> sees the open 2v2 lobby with 1/4 humans
  rm.handleMessage(observer, { type: 'list_rooms' });
  const listMsg = inbox
    .get(observer)!
    .find((m): m is Extract<ServerMessage, { type: 'room_list' }> => m.type === 'room_list');
  assert.ok(listMsg);
  const listed = listMsg.rooms.find((r) => r.roomCode === p1RoomMsg.room.roomCode);
  assert.ok(listed);
  assert.equal(listed.humanCount, 1);
  assert.equal(listed.maxHumans, 4);

  // Second player hits quick_match for 2v2 -> joins the exact same room automatically
  rm.handleMessage(p2, {
    type: 'quick_match',
    mode: '2v2',
    targetScore: 5,
    playerName: 'Sora_QM',
    characterId: 'sora',
  });
  const p2RoomMsg = inbox
    .get(p2)!
    .find((m): m is Extract<ServerMessage, { type: 'room_state' }> => m.type === 'room_state');
  assert.ok(p2RoomMsg);
  assert.equal(p2RoomMsg.room.roomCode, p1RoomMsg.room.roomCode);
  const p2Seat = p2RoomMsg.room.seats.find((s) => s.clientId === p2);
  assert.equal(p2Seat?.team, 'right');

  // 2. Solo host creates 1v1 room -> default start_match requires 2 players, allowSoloBot starts live 60Hz match
  const solo = register();
  rm.handleMessage(solo, {
    type: 'create_room',
    mode: '1v1',
    targetScore: 3,
    playerName: 'SoloHost',
    characterId: 'hana',
  });
  const soloJoin = inbox
    .get(solo)!
    .find((m): m is Extract<ServerMessage, { type: 'room_state' }> => m.type === 'room_state');
  assert.ok(soloJoin);
  const soloCode = soloJoin.room.roomCode;

  // Without allowSoloBot -> rejected with NEED_MORE_PLAYERS
  rm.handleMessage(solo, { type: 'start_match' });
  const needMoreErr = inbox
    .get(solo)!
    .find((m): m is Extract<ServerMessage, { type: 'error' }> => m.type === 'error');
  assert.equal(needMoreErr?.code, 'NEED_MORE_PLAYERS');

  // With allowSoloBot: true -> countdown -> playing -> gameover -> rematch back to lobby
  rm.handleMessage(solo, { type: 'start_match', allowSoloBot: true });
  assert.equal(rm.getRoomSnapshot(soloCode)?.status, 'countdown');

  for (let i = 0; i < 30; i += 1) {
    now += CONFIG.canvas.fixedDt * 1000;
    rm.stepTick(CONFIG.canvas.fixedDt, now);
    if (rm.getRoomSnapshot(soloCode)?.status === 'playing') break;
  }
  assert.equal(rm.getRoomSnapshot(soloCode)?.status, 'playing');

  let safety = 0;
  while (rm.getRoomSnapshot(soloCode)?.status === 'playing' && safety < 60 * 120) {
    now += CONFIG.canvas.fixedDt * 1000;
    rm.stepTick(CONFIG.canvas.fixedDt, now);
    safety += 1;
  }
  assert.equal(rm.getRoomSnapshot(soloCode)?.status, 'gameover');

  rm.handleMessage(solo, { type: 'rematch' });
  const afterRematch = rm.getRoomSnapshot(soloCode);
  assert.equal(afterRematch?.status, 'lobby');
  assert.equal(afterRematch?.seats.find((s) => s.clientId === solo)?.ready, false);
});

test('Phase 12: Quick Emote whitelist + cooldown, read-only Spectator mode, and Authoritative Leaderboard', () => {
  // Protocol validation rejects unknown emote IDs and accepts whitelisted IDs
  assert.equal(parseClientMessage(JSON.stringify({ type: 'emote', emoteId: 'hack_emote' })), null);
  const validEmoteMsg = parseClientMessage(JSON.stringify({ type: 'emote', emoteId: 'nice' }));
  assert.deepEqual(validEmoteMsg, { type: 'emote', emoteId: 'nice' });
  const validSpectateMsg = parseClientMessage(
    JSON.stringify({ type: 'join_spectator', roomCode: 'ab12', playerName: 'ViewerA' })
  );
  assert.equal(validSpectateMsg?.type, 'join_spectator');

  let now = Date.now();
  const rm = new MultiplayerRoomManager({ countdownDurationSec: 0.1 });
  const inbox = new Map<string, ServerMessage[]>();
  const register = () => {
    const msgs: ServerMessage[] = [];
    const clientId = rm.registerClient((m: ServerMessage) => msgs.push(m));
    inbox.set(clientId, msgs);
    return clientId;
  };

  const host = register();
  const guest = register();
  const spectator = register();

  rm.handleMessage(host, {
    type: 'create_room',
    mode: '1v1',
    targetScore: 3,
    playerName: 'HanaCaptain',
    characterId: 'hana',
    mmr: 1200,
  });
  const hostRoom = inbox
    .get(host)!
    .find((m): m is Extract<ServerMessage, { type: 'room_state' }> => m.type === 'room_state');
  assert.ok(hostRoom);
  const code = hostRoom.room.roomCode;

  rm.handleMessage(guest, {
    type: 'join_room',
    roomCode: code,
    playerName: 'SoraAce',
    characterId: 'sora',
    mmr: 1180,
  });
  rm.handleMessage(guest, { type: 'set_ready', ready: true });

  // Spectator joins read-only
  rm.handleMessage(spectator, {
    type: 'join_spectator',
    roomCode: code,
    playerName: 'FanClub01',
  });
  const roomWithSpec = rm.getRoomSnapshot(code);
  assert.ok(roomWithSpec);
  assert.equal(roomWithSpec.spectatorCount, 1);
  assert.equal(
    roomWithSpec.seats.some((s) => s.clientId === spectator),
    false
  );

  // Quick Emote broadcasts to host, guest, and spectator; immediate repeat hits EMOTE_COOLDOWN
  rm.handleMessage(host, { type: 'emote', emoteId: 'nice' });
  const hostEmotes = inbox.get(host)!.filter((m) => m.type === 'room_emote');
  const guestEmotes = inbox.get(guest)!.filter((m) => m.type === 'room_emote');
  const specEmotes = inbox.get(spectator)!.filter((m) => m.type === 'room_emote');
  assert.equal(hostEmotes.length, 1);
  assert.equal(guestEmotes.length, 1);
  assert.equal(specEmotes.length, 1);

  rm.handleMessage(host, { type: 'emote', emoteId: 'hype' });
  const cooldownErr = inbox
    .get(host)!
    .find((m): m is Extract<ServerMessage, { type: 'error' }> => m.type === 'error' && m.code === 'EMOTE_COOLDOWN');
  assert.ok(cooldownErr);

  // Start match -> advance to playing -> spectator receives match_snapshot & cannot affect simulation via input
  rm.handleMessage(host, { type: 'start_match' });
  for (let i = 0; i < 20; i += 1) {
    now += CONFIG.canvas.fixedDt * 1000;
    rm.stepTick(CONFIG.canvas.fixedDt, now);
    if (rm.getRoomSnapshot(code)?.status === 'playing') break;
  }
  assert.equal(rm.getRoomSnapshot(code)?.status, 'playing');

  // Spectator tries sending input -> strictly ignored (never appears in lastProcessedSeqByClient)
  rm.handleMessage(spectator, {
    type: 'input',
    frame: {
      seq: 7,
      left: true,
      right: false,
      jump: true,
      action: true,
      skill: true,
      axisX: -1,
      axisY: 0,
      clientTime: now,
    },
  });
  for (let i = 0; i < 6; i += 1) {
    now += CONFIG.canvas.fixedDt * 1000;
    rm.stepTick(CONFIG.canvas.fixedDt, now);
  }
  const specSnaps = inbox
    .get(spectator)!
    .filter((m): m is Extract<ServerMessage, { type: 'match_snapshot' }> => m.type === 'match_snapshot');
  assert.ok(specSnaps.length >= 1);
  assert.equal(specSnaps[specSnaps.length - 1].snapshot.lastProcessedSeqByClient[spectator], undefined);

  // Complete match -> live leaderboard records both players sorted by MMR descending
  let safety = 0;
  while (rm.getRoomSnapshot(code)?.status === 'playing' && safety < 60 * 300) {
    now += CONFIG.canvas.fixedDt * 1000;
    rm.stepTick(CONFIG.canvas.fixedDt, now);
    safety += 1;
  }
  assert.equal(rm.getRoomSnapshot(code)?.status, 'gameover');

  rm.handleMessage(spectator, { type: 'request_leaderboard' });
  const lbMsg = inbox
    .get(spectator)!
    .find((m): m is Extract<ServerMessage, { type: 'leaderboard' }> => m.type === 'leaderboard');
  assert.ok(lbMsg);
  assert.ok(lbMsg.seasonName.length > 0);
  assert.equal(lbMsg.entries.length, 2);
  assert.ok(lbMsg.entries[0].mmr >= lbMsg.entries[1].mmr);
  assert.equal(lbMsg.entries[0].wins + lbMsg.entries[1].wins, 1);
  assert.equal(lbMsg.entries[0].losses + lbMsg.entries[1].losses, 1);
});

test('Online Upgrade: 30Hz snapshots, 48ms interp delay, 0ms Client-Side Prediction, base characterId & VFX sync', () => {
  assert.equal(SERVER_SNAPSHOT_RATE_HZ, 30);
  assert.ok(
    DEFAULT_INTERPOLATION_DELAY_MS >= 45 && DEFAULT_INTERPOLATION_DELAY_MS <= 50,
    `Expected 45..50ms interp delay, got ${DEFAULT_INTERPOLATION_DELAY_MS}`
  );

  // Base characterId resolution strips seat prefix cleanly
  assert.equal(resolveOnlineBaseCharacterId('seat_0_nishikawa'), 'nishikawa');
  assert.equal(resolveOnlineBaseCharacterId('seat_3_akira', 'akira'), 'akira');
  assert.equal(resolveOnlineBaseCharacterId('seat_1_mio', undefined), 'mio');

  // Lightweight ball special flags propagate cleanly through createNetBallSnapshot
  const specialBall = createBallEntity(520, 260);
  specialBall.isThunderSpike = true;
  specialBall.straightFlightActive = true;
  specialBall.ballTrailElement = 'lightning';
  const netBall = createNetBallSnapshot(specialBall);
  assert.equal(netBall.isThunderSpike, true);
  assert.equal(netBall.straightFlightActive, true);
  assert.equal(netBall.ballTrailElement, 'lightning');

  // LocalPlayerPredictor provides immediate 0ms run & jump prediction + smooth reconciliation
  const hanaData = { ...CHARACTERS[0], isHuman: true };
  const entity: any = {
    data: hanaData,
    x: 320,
    y: CONFIG.court.floorY,
    prevX: 320,
    prevY: CONFIG.court.floorY,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: true,
    jumpPeakY: CONFIG.court.floorY,
    jumpTime: 0,
    coyoteTimer: 0,
    jumpBufferTimer: 0,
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
    stamina: 100,
    maxStamina: 100,
    skillCooldown: 0,
    skillActiveTimer: 0,
    skillArmed: false,
    teamTempoBuffTimer: 0,
    aiState: 'Idle',
    aiTargetX: 320,
    aiReactionTimer: 0,
    aiShouldJump: false,
    aiJumpDelay: 0,
    aiAssigned: false,
    aiPlannedAttack: 'open',
    aiPlannedSet: 'open',
    netFaultCooldown: 0,
    walkCycle: 0,
    rig: createInitialRig(),
  };

  const predictor = new LocalPlayerPredictor();
  const dt = CONFIG.canvas.fixedDt;
  predictor.predictStep(entity, [entity], specialBall, 1, 1, false, dt);
  assert.ok(entity.x > 320, 'Local run input must move predicted entity immediately (0ms)');
  predictor.predictStep(entity, [entity], specialBall, 2, 1, true, dt);
  assert.equal(entity.grounded, false, 'Local jump input must lift predicted entity immediately (0ms)');
  assert.ok(entity.y < CONFIG.court.floorY);

  // Small drift (< 6px) stays in deadzone; moderate drift (24px) eases smoothly; large drift (> 80px) snaps
  const authBase = {
    seatIndex: 0,
    team: 'left' as const,
    role: 'WS' as const,
    characterId: 'hana',
    x: entity.x + 2,
    y: entity.y,
    vx: entity.vx,
    vy: entity.vy,
    facing: 1 as const,
    grounded: entity.grounded,
    pose: 'jump' as const,
    stamina: 95,
    maxStamina: 100,
    skillCooldown: 0,
    skillActive: false,
    isHuman: true,
    clientId: 'c1',
  };
  const rDead = predictor.reconcile(entity, authBase, 2, 'rally', [entity], specialBall, dt);
  assert.equal(rDead.mode, 'deadzone');

  const rSmooth = predictor.reconcile(
    entity,
    { ...authBase, x: entity.x + 24 },
    2,
    'rally',
    [entity],
    specialBall,
    dt
  );
  assert.equal(rSmooth.mode, 'smooth');

  const rSnap = predictor.reconcile(
    entity,
    { ...authBase, x: entity.x + 140 },
    2,
    'rally',
    [entity],
    specialBall,
    dt
  );
  assert.equal(rSnap.mode, 'snap');
  assert.equal(entity.prevX, entity.x);
  for (const phase of ['point_scored', 'serve_ready', 'serve_ready'] as const) {
    const x = phase === 'point_scored' ? 530 : 180;
    predictor.reconcile(entity, { ...authBase, x, y: CONFIG.court.floorY, grounded: true },
      2, phase, [entity], specialBall, dt);
    for (const alpha of [0, 0.75, 0.1, 1]) {
      assert.equal(entity.prevX + (entity.x - entity.prevX) * alpha, x);
      assert.equal(entity.prevY + (entity.y - entity.prevY) * alpha, CONFIG.court.floorY);
    }
  }

  // Online TouchFeedback caps hitstop cleanly at 2 frames while preserving zoom & audio
  const onlinePlan = resolveTouchFeedbackPlan(
    {
      touchId: 99,
      kind: 'block_break',
      x: 640,
      y: 290,
      outVx: 900,
      outVy: 340,
      speedPx: 960,
      speedKmh: 150,
      grade: 'PERFECT',
      skillId: null,
      charHeightH: 122,
      color: '#FF7058',
      label: 'BLOCK BREAK!',
      directionReversed: true,
    },
    { maxHitstopSteps: 2 }
  );
  assert.ok(onlinePlan.hitstopSteps <= 2, 'Online hitstop must be capped <= 2 steps');
  assert.ok(onlinePlan.cameraZoomBoost > 0, 'Online block_break preserves camera zoom');
});

test('Online Lineless & Mirror Match: seat_* IDs resolve canonical specs, uniforms & profiles', () => {
  assert.equal(resolveBaseCharacterId('seat_0_hana'), 'hana');
  assert.equal(resolveBaseCharacterId('seat_3_nishikawa'), 'nishikawa');
  assert.equal(resolveBaseCharacterId('seat_5_cn_nghiem'), 'cn_nghiem');
  assert.equal(resolveBaseCharacterId('hana'), 'hana');
  assert.equal(resolveBaseCharacterId(undefined), '');

  const hanaBase = getCharacterById('hana');
  const hanaApp = resolveCharacterAppearance(hanaBase);
  const hanaSpecOffline = resolveLinelessSpec(hanaBase, hanaApp);
  const hanaSpecSeat0 = resolveLinelessSpec({ ...hanaBase, id: 'seat_0_hana' }, hanaApp);
  const hanaSpecSeat3 = resolveLinelessSpec({ ...hanaBase, id: 'seat_3_hana' }, hanaApp);
  assert.equal(hanaSpecSeat0.id, hanaSpecOffline.id, 'seat_0_hana must match offline Lineless spec');
  assert.equal(hanaSpecSeat3.id, hanaSpecOffline.id, 'mirror match seat_3_hana must match offline Lineless spec');
  assert.deepEqual(
    cutoutUniforms[resolveBaseCharacterId('seat_0_hana')],
    cutoutUniforms.hana,
    'seat_0_hana uniform lookup must match hana'
  );

  const nishiBase = getCharacterById('nishikawa');
  const nishiApp = resolveCharacterAppearance(nishiBase);
  const nishiSpecOffline = resolveLinelessSpec(nishiBase, nishiApp);
  const nishiSpecSeat3 = resolveLinelessSpec({ ...nishiBase, id: 'seat_3_nishikawa' }, nishiApp);
  assert.equal(nishiSpecSeat3.id, nishiSpecOffline.id, 'seat_3_nishikawa must match offline Lineless spec');
});

test('Online Deep Fix: latched edges, serve_tossed timing meter, phase-snap players & gravity extrapolation', () => {
  // 1. Edge-latch test: skill pulse overwritten before step() must still fire
  const seats = [
    { seatIndex: 0, team: 'left' as const, role: 'WS' as const, isAi: false, clientId: 'c1', playerName: 'P1', characterId: 'hana', ready: true, connected: true, pingMs: 0 },
    { seatIndex: 1, team: 'left' as const, role: 'S' as const, isAi: true, clientId: null, playerName: 'AI S', characterId: 'mio', ready: true, connected: true, pingMs: 0 },
    { seatIndex: 2, team: 'left' as const, role: 'MB' as const, isAi: true, clientId: null, playerName: 'AI MB', characterId: 'rin', ready: true, connected: true, pingMs: 0 },
    { seatIndex: 3, team: 'right' as const, role: 'WS' as const, isAi: true, clientId: null, playerName: 'AI WS', characterId: 'sora', ready: true, connected: true, pingMs: 0 },
    { seatIndex: 4, team: 'right' as const, role: 'S' as const, isAi: true, clientId: null, playerName: 'AI S', characterId: 'yuki', ready: true, connected: true, pingMs: 0 },
    { seatIndex: 5, team: 'right' as const, role: 'MB' as const, isAi: true, clientId: null, playerName: 'AI MB', characterId: 'kuroe', ready: true, connected: true, pingMs: 0 },
  ];
  const sim = new AuthoritativeVolleyballSim('TEST99', seats, 5, 'normal', () => 0.5);
  assert.equal(sim.rallyPhase, 'serve_ready');
  for (let frame = 0; frame < 60; frame++) {
    sim.step(CONFIG.canvas.fixedDt);
    assert.equal(sim.players[0].x, CONFIG.court.serveLeftX);
    assert.equal(sim.ball.x, sim.players[0].x + 20);
  }

  // Send 1-frame spike pulse followed immediately by neutral frame before step()
  sim.submitInput('c1', { seq: 1, left: false, right: false, jump: false, action: false, skill: false, spike: true, rcv: false, slide: false, block: false, feint: false, separateJump: true, axisX: 0, axisY: 0, clientTime: 0 });
  sim.submitInput('c1', { seq: 2, left: false, right: false, jump: false, action: false, skill: false, spike: false, rcv: false, slide: false, block: false, feint: false, separateJump: true, axisX: 0, axisY: 0, clientTime: 16 });
  sim.step(CONFIG.canvas.fixedDt);
  assert.equal(sim.rallyPhase, 'serve_tossed', 'Latched spike edge must transition serve_ready -> serve_tossed');

  for (let frame = 0; frame < 10; frame++) {
    sim.step(CONFIG.canvas.fixedDt);
    assert.equal(sim.players[0].x, CONFIG.court.serveLeftX);
  }
  const tossedSnap = sim.getSnapshot(1000);
  assert.equal(tossedSnap.rallyPhase, 'serve_tossed');
  assert.ok(typeof tossedSnap.serveMeter === 'number' && tossedSnap.serveMeter >= 0 && tossedSnap.serveMeter <= 1);
  assert.ok(tossedSnap.serveType !== undefined);

  // Advance to jump-toss takeoff window, jump, and strike serve -> transitions into rally
  for (let i = 0; i < 8; i++) sim.step(CONFIG.canvas.fixedDt);
  sim.submitInput('c1', { seq: 3, left: false, right: false, jump: true, action: false, skill: false, spike: false, rcv: false, slide: false, block: false, feint: false, separateJump: true, axisX: 0, axisY: 0, clientTime: 150 });
  sim.step(CONFIG.canvas.fixedDt);
  for (let i = 0; i < 12; i++) sim.step(CONFIG.canvas.fixedDt);
  sim.submitInput('c1', { seq: 4, left: false, right: false, jump: false, action: true, skill: false, spike: true, rcv: false, slide: false, block: false, feint: false, separateJump: true, axisX: 0, axisY: 0, clientTime: 350 });
  sim.step(CONFIG.canvas.fixedDt);
  const events = sim.drainEvents();
  const serveEv = events.find((e) => e.kind === 'serve');
  assert.equal(sim.rallyPhase, 'rally', 'Serve contact during serve_tossed must transition to rally');
  assert.ok(serveEv, 'Must emit serve event on contact');

  // 2. SnapshotInterpolator snaps BOTH ball & players when transitioning into serve_ready
  const interp = new SnapshotInterpolator({ interpolationDelayMs: 0, maxExtrapolationMs: 60 });
  const baseSnap: NetMatchSnapshot = {
    roomCode: 'SNAP1',
    tick: 10,
    serverTime: 1000,
    rallyPhase: 'point_scored',
    leftScore: 1,
    rightScore: 0,
    targetScore: 5,
    servingTeam: 'left',
    touchTeam: null,
    touchCount: 0,
    winner: null,
    lastProcessedSeqByClient: {},
    ball: createNetBallSnapshot(createBallEntity(900, 400)),
    players: tossedSnap.players.map((p) => ({ ...p, x: 500 })),
  };
  const resetSnap: NetMatchSnapshot = {
    ...baseSnap,
    tick: 12,
    serverTime: 1040,
    rallyPhase: 'serve_ready',
    players: tossedSnap.players.map((p) => ({ ...p, x: 180 })),
  };
  interp.push(baseSnap, 1000);
  interp.push(resetSnap, 1040);
  const mid = interp.sampleAtServerTime(1020)!;
  assert.equal(mid.players[0].x, 180, 'Players must snap cleanly on serve_ready reset without rubberbanding');

  // 3. Extrapolation applies gravity to non-straight-flight balls
  const gravInterp = new SnapshotInterpolator({ interpolationDelayMs: 0, maxExtrapolationMs: 100 });
  const b = createBallEntity(500, 300);
  b.inPlay = true;
  b.vx = 400;
  b.vy = 0;
  b.straightFlightActive = false;
  gravInterp.push({ ...baseSnap, tick: 1, serverTime: 980, rallyPhase: 'rally', ball: createNetBallSnapshot(b) }, 980);
  gravInterp.push({ ...baseSnap, tick: 2, serverTime: 1000, rallyPhase: 'rally', ball: createNetBallSnapshot(b) }, 1000);
  const ext = gravInterp.sampleAtServerTime(1050)!;
  assert.ok(ext.ball.y > 300 && ext.ball.vy > 0, 'Extrapolated ball must curve downward under gravity');
});



