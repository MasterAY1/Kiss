import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  parseRemoteMessage,
  ROOM_CODE_ALPHABET,
  type RemoteServerMessage,
  type RemoteVarietyId,
} from './src/utils/remoteProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_ROOMS = 250;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const MAX_MSGS_PER_SECOND = 90;

interface RemoteRoom {
  id: string;
  host: WebSocket | null;
  controller: WebSocket | null;
  activeVariety: RemoteVarietyId;
  lastActivityAt: number;
}

const rooms = new Map<string, RemoteRoom>();

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sendJson(ws: WebSocket | null | undefined, payload: RemoteServerMessage): void {
  if (!ws || ws.readyState !== WebSocket.OPEN) return;
  try {
    ws.send(JSON.stringify(payload));
  } catch {
    // Ignore closed socket race
  }
}

function pruneIdleRooms(): void {
  const now = Date.now();
  for (const [id, room] of rooms) {
    const bothGone = !room.host && !room.controller;
    if (bothGone || now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
      rooms.delete(id);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Lightweight health & new pairing room generator endpoint
  app.get('/api/remote/new-room', (_req, res) => {
    pruneIdleRooms();
    const roomId = generateRoomCode();
    res.json({ roomId });
  });

  const server = http.createServer(app);

  // Real-time WebSocket relay for phone-to-desktop 3D packaging control
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 2048,
  });

  const cleanupTimer = setInterval(pruneIdleRooms, 60_000);
  cleanupTimer.unref();

  wss.on('connection', (ws: WebSocket) => {
    let joinedRoomId: string | null = null;
    let role: 'host' | 'controller' | null = null;
    let msgWindowStart = Date.now();
    let msgCount = 0;

    ws.on('message', (data) => {
      const now = Date.now();
      if (now - msgWindowStart > 1000) {
        msgWindowStart = now;
        msgCount = 0;
      }
      msgCount += 1;
      if (msgCount > MAX_MSGS_PER_SECOND) return;

      const raw = typeof data === 'string' ? data : data.toString('utf8');
      const msg = parseRemoteMessage(raw);
      if (!msg) return;

      if (msg.type === 'host:join') {
        pruneIdleRooms();
        if (!rooms.has(msg.roomId) && rooms.size >= MAX_ROOMS) {
          sendJson(ws, {
            type: 'error',
            code: 'CAPACITY',
            message: 'Pairing service is momentarily busy. Please retry.',
          });
          return;
        }
        let room = rooms.get(msg.roomId);
        if (!room) {
          room = {
            id: msg.roomId,
            host: ws,
            controller: null,
            activeVariety: msg.activeVariety ?? 'classic-red',
            lastActivityAt: now,
          };
          rooms.set(msg.roomId, room);
        } else {
          room.host = ws;
          if (msg.activeVariety) room.activeVariety = msg.activeVariety;
          room.lastActivityAt = now;
        }
        joinedRoomId = msg.roomId;
        role = 'host';

        sendJson(ws, {
          type: 'room:ready',
          roomId: room.id,
          controllerConnected: Boolean(room.controller),
        });
        if (room.controller) {
          sendJson(room.controller, {
            type: 'presence:update',
            controllerConnected: true,
            hostConnected: true,
          });
          sendJson(room.controller, {
            type: 'stage:variety',
            varietyId: room.activeVariety,
          });
        }
        return;
      }

      if (msg.type === 'controller:join') {
        const room = rooms.get(msg.roomId);
        if (!room || !room.host) {
          sendJson(ws, {
            type: 'error',
            code: 'ROOM_NOT_FOUND',
            message: 'That pairing code was not found. Check the code on your main screen.',
          });
          return;
        }
        if (room.controller && room.controller !== ws) {
          try {
            room.controller.close(1000, 'Replaced by another controller');
          } catch {
            // Ignore close errors
          }
        }
        room.controller = ws;
        room.lastActivityAt = now;
        joinedRoomId = msg.roomId;
        role = 'controller';

        sendJson(ws, {
          type: 'controller:joined',
          roomId: room.id,
          activeVariety: room.activeVariety,
        });
        sendJson(room.host, {
          type: 'presence:update',
          controllerConnected: true,
          hostConnected: true,
        });
        return;
      }

      const room = rooms.get(msg.roomId);
      if (!room) return;
      room.lastActivityAt = now;

      if (msg.type === 'host:variety' && role === 'host' && room.host === ws) {
        room.activeVariety = msg.varietyId;
        sendJson(room.controller, {
          type: 'stage:variety',
          varietyId: msg.varietyId,
        });
        return;
      }

      if (role !== 'controller' || room.controller !== ws) return;

      switch (msg.type) {
        case 'controller:tilt':
          sendJson(room.host, {
            type: 'stage:tilt',
            beta: msg.beta,
            gamma: msg.gamma,
          });
          break;
        case 'controller:drag':
          sendJson(room.host, {
            type: 'stage:drag',
            dx: msg.dx,
            dy: msg.dy,
          });
          break;
        case 'controller:swipe':
          sendJson(room.host, {
            type: 'stage:swipe',
            direction: msg.direction,
          });
          break;
        case 'controller:variety':
          room.activeVariety = msg.varietyId;
          sendJson(room.host, {
            type: 'stage:variety',
            varietyId: msg.varietyId,
          });
          break;
        case 'controller:recenter':
          sendJson(room.host, { type: 'stage:recenter' });
          break;
      }
    });

    ws.on('close', () => {
      if (!joinedRoomId) return;
      const room = rooms.get(joinedRoomId);
      if (!room) return;

      if (role === 'controller' && room.controller === ws) {
        room.controller = null;
        sendJson(room.host, {
          type: 'presence:update',
          controllerConnected: false,
          hostConnected: Boolean(room.host),
        });
      } else if (role === 'host' && room.host === ws) {
        room.host = null;
        sendJson(room.controller, {
          type: 'presence:update',
          controllerConnected: Boolean(room.controller),
          hostConnected: false,
        });
      }

      if (!room.host && !room.controller) {
        rooms.delete(joinedRoomId);
      }
    });
  });

  if (IS_PROD) {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Fallback index.html rendering if needed
    app.use(async (req, res, next) => {
      if (req.method !== 'GET' || req.originalUrl.startsWith('/api')) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let html = fs.readFileSync(indexPath, 'utf-8');
        html = await vite.transformIndexHtml(req.originalUrl, html);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`KISS 3D server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start KISS server:', err);
  process.exit(1);
});
