import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { Duplex } from 'node:stream';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import { CONFIG } from './src/game/config.ts';
import {
  MultiplayerRoomManager,
  SERVER_TICK_RATE_HZ,
} from './src/game/multiplayer/roomManager.ts';

// Express + WebSocket Authoritative Multiplayer Server for Spike Girls.
// Runs on port 3000 alongside Vite dev middlewares (dev) or static dist/ (production).

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export interface MultiplayerServerHandle {
  app: express.Express;
  server: http.Server;
  wss: WebSocketServer;
  roomManager: MultiplayerRoomManager;
  close: () => Promise<void>;
}

interface AliveWebSocket extends WebSocket {
  isAlive?: boolean;
  clientId?: string;
}

export function attachMultiplayerWebSocket(
  server: http.Server,
  options?: { countdownDurationSec?: number; reconnectGraceMs?: number; enableTickLoop?: boolean }
): {
  wss: WebSocketServer;
  roomManager: MultiplayerRoomManager;
  stopTimers: () => void;
} {
  const roomManager = new MultiplayerRoomManager({
    countdownDurationSec: options?.countdownDurationSec,
    reconnectGraceMs: options?.reconnectGraceMs,
  });

  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 8 * 1024, // 8KB ceiling blocks payload-flooding DoS
  });

  const handleUpgrade = (
    req: http.IncomingMessage,
    socket: Duplex,
    head: Buffer
  ) => {
    let pathname = '';
    try {
      pathname = new URL(req.url ?? '', 'http://localhost').pathname;
    } catch {
      return;
    }
    if (pathname !== '/ws/multiplayer') {
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  };
  server.on('upgrade', handleUpgrade);

  wss.on('connection', (rawWs: WebSocket) => {
    const ws = rawWs as AliveWebSocket;
    ws.isAlive = true;

    const sendFn = (msg: unknown) => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify(msg));
      }
    };

    const clientId = roomManager.registerClient(sendFn);
    ws.clientId = clientId;

    ws.on('pong', () => {
      ws.isAlive = true;
    });

    ws.on('message', (data) => {
      const text = typeof data === 'string' ? data : data.toString('utf8');
      if (ws.clientId) {
        ws.clientId = roomManager.handleRawMessage(ws.clientId, text, Date.now());
      }
    });

    ws.on('close', () => {
      if (ws.clientId) {
        roomManager.handleDisconnect(ws.clientId, Date.now(), sendFn);
      }
    });

    ws.on('error', () => {
      if (ws.clientId) {
        roomManager.handleDisconnect(ws.clientId, Date.now(), sendFn);
      }
    });
  });

  // Fixed-timestep 60Hz server simulation loop (decoupled from individual socket events)
  let simTimer: ReturnType<typeof setInterval> | null = null;
  if (options?.enableTickLoop !== false) {
    const fixedDt = CONFIG.canvas.fixedDt;
    const tickMs = 1000 / SERVER_TICK_RATE_HZ;
    let lastTime = Date.now();
    let accumulator = 0;

    simTimer = setInterval(() => {
      const now = Date.now();
      const elapsedSec = Math.min(0.1, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;
      accumulator += elapsedSec;

      let steps = 0;
      while (accumulator >= fixedDt && steps < 4) {
        roomManager.stepTick(fixedDt, now);
        accumulator -= fixedDt;
        steps += 1;
      }
    }, Math.max(8, Math.floor(tickMs)));
  }

  // Heartbeat sweep every 20s to terminate half-open dead sockets cleanly
  const heartbeatTimer = setInterval(() => {
    for (const rawWs of wss.clients) {
      const ws = rawWs as AliveWebSocket;
      if (ws.isAlive === false) {
        ws.terminate();
        continue;
      }
      ws.isAlive = false;
      try {
        ws.ping();
      } catch {
        ws.terminate();
      }
    }
  }, 20_000);

  const stopTimers = () => {
    server.off('upgrade', handleUpgrade);
    if (simTimer) {
      clearInterval(simTimer);
      simTimer = null;
    }
    clearInterval(heartbeatTimer);
  };

  return { wss, roomManager, stopTimers };
}

export async function createAppServer(options?: {
  attachVite?: boolean;
  countdownDurationSec?: number;
  reconnectGraceMs?: number;
}): Promise<MultiplayerServerHandle> {
  const app = express();
  app.disable('x-powered-by');
  const server = http.createServer(app);
  const startedAt = Date.now();

  const { wss, roomManager, stopTimers } = attachMultiplayerWebSocket(server, {
    countdownDurationSec: options?.countdownDurationSec,
    reconnectGraceMs: options?.reconnectGraceMs,
  });

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
    });
  });

  app.get('/api/multiplayer/status', (_req, res) => {
    res.json({
      ok: true,
      uptimeSec: Math.round((Date.now() - startedAt) / 1000),
      ...roomManager.getStats(),
    });
  });

  app.get('/api/multiplayer/leaderboard', (_req, res) => {
    res.json({
      ok: true,
      seasonName: roomManager.getSeasonName(),
      entries: roomManager.getLeaderboard(25),
    });
  });

  const distDir = path.resolve(__dirname, 'dist');
  const hasDistBuild = fs.existsSync(path.join(distDir, 'index.html'));
  const runningUnderTsx = process.execArgv.some((arg) => arg.includes('tsx'));
  const isExplicitProd =
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.RENDER) ||
    Boolean(process.env.K_SERVICE);
  const isProd =
    hasDistBuild &&
    (isExplicitProd ||
      (!runningUnderTsx &&
        process.env.npm_lifecycle_event !== 'dev' &&
        process.env.npm_lifecycle_event === 'start'));
  const shouldAttachVite = options?.attachVite ?? !isProd;

  if (shouldAttachVite) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api/') || req.path.startsWith('/ws/')) {
        next();
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const close = async () => {
    stopTimers();
    for (const client of wss.clients) {
      client.terminate();
    }
    await new Promise<void>((resolve) => wss.close(() => resolve()));
    await new Promise<void>((resolve) => server.close(() => resolve()));
  };

  return { app, server, wss, roomManager, close };
}

// Start server directly when executed as main entry point (tsx server.ts / node server.ts)
function isExecutedDirectly(): boolean {
  if (!process.argv[1]) return false;
  try {
    return fs.realpathSync(process.argv[1]) === fs.realpathSync(__filename);
  } catch {
    return path.resolve(process.argv[1]) === path.resolve(__filename);
  }
}

function resolveListenPort(): number {
  const portFlagIdx = process.argv.indexOf('--port');
  if (portFlagIdx !== -1 && process.argv[portFlagIdx + 1]) {
    const cliPort = Number(process.argv[portFlagIdx + 1]);
    if (Number.isInteger(cliPort) && cliPort > 0 && cliPort < 65536) {
      return cliPort;
    }
  }
  const envPort = Number(process.env.PORT);
  if (Number.isInteger(envPort) && envPort > 0 && envPort < 65536) {
    return envPort;
  }
  return 3000;
}

if (isExecutedDirectly()) {
  const PORT = resolveListenPort();
  createAppServer()
    .then(({ server, close }) => {
      server.listen(PORT, '0.0.0.0', () => {
        console.log(`[Skyline Spike] Server listening on http://0.0.0.0:${PORT} (WS /ws/multiplayer)`);
      });

      const shutdown = () => {
        void close().finally(() => process.exit(0));
      };
      process.on('SIGTERM', shutdown);
      process.on('SIGINT', shutdown);
    })
    .catch((err) => {
      console.error('[Skyline Spike] Failed to start server:', err);
      process.exit(1);
    });
}
