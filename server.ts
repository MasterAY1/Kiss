import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Response } from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  isValidPackSize,
  isValidRoomCode,
  isValidVarietyId,
  normalizeRoomCode,
  parseRemoteMessage,
  ROOM_CODE_ALPHABET,
  type RemoteClientMessage,
  type RemotePackSize,
  type RemoteServerMessage,
  type RemoteVarietyId,
} from './src/utils/remoteProtocol.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const MAX_ROOMS = 250;
const ROOM_IDLE_TTL_MS = 30 * 60 * 1000;
const ROOM_PENDING_GRACE_MS = 2 * 60 * 1000;
const MAX_MSGS_PER_SECOND = 90;

type RemotePeer =
  | { kind: 'ws'; ws: WebSocket; id: string }
  | { kind: 'sse'; res: Response; id: string; heartbeat: ReturnType<typeof setInterval> };

interface RemoteRoom {
  id: string;
  host: RemotePeer | null;
  controller: RemotePeer | null;
  activeVariety: RemoteVarietyId;
  activePackSize: RemotePackSize;
  createdAt: number;
  lastActivityAt: number;
}

const rooms = new Map<string, RemoteRoom>();

function generatePeerId(): string {
  return crypto.randomBytes(6).toString('hex');
}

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

function isPeerOpen(peer: RemotePeer | null | undefined): boolean {
  if (!peer) return false;
  if (peer.kind === 'ws') {
    return peer.ws.readyState === WebSocket.OPEN;
  }
  return !peer.res.writableEnded && !peer.res.destroyed;
}

function sendJson(peer: RemotePeer | null | undefined, payload: RemoteServerMessage): void {
  if (!isPeerOpen(peer) || !peer) return;
  const serialized = JSON.stringify(payload);
  try {
    if (peer.kind === 'ws') {
      peer.ws.send(serialized);
    } else {
      peer.res.write(`data: ${serialized}\n\n`);
    }
  } catch {
    // Ignore closed connection races
  }
}

function closePeer(peer: RemotePeer | null | undefined, reason: string): void {
  if (!peer) return;
  try {
    if (peer.kind === 'ws') {
      if (peer.ws.readyState === WebSocket.OPEN || peer.ws.readyState === WebSocket.CONNECTING) {
        peer.ws.close(1000, reason);
      }
    } else {
      clearInterval(peer.heartbeat);
      if (!peer.res.writableEnded) {
        peer.res.end();
      }
    }
  } catch {
    // Ignore close errors
  }
}

function pruneIdleRooms(): void {
  const now = Date.now();
  for (const [id, room] of rooms) {
    if (room.host && !isPeerOpen(room.host)) room.host = null;
    if (room.controller && !isPeerOpen(room.controller)) room.controller = null;

    const bothGone = !room.host && !room.controller;
    const graceExpired = now - room.lastActivityAt > ROOM_PENDING_GRACE_MS;
    if ((bothGone && graceExpired) || now - room.lastActivityAt > ROOM_IDLE_TTL_MS) {
      rooms.delete(id);
    }
  }
}

function joinHostPeer(
  roomId: string,
  peer: RemotePeer,
  activeVariety?: RemoteVarietyId,
  activePackSize?: RemotePackSize,
): boolean {
  pruneIdleRooms();
  const now = Date.now();
  if (!rooms.has(roomId) && rooms.size >= MAX_ROOMS) {
    sendJson(peer, {
      type: 'error',
      code: 'CAPACITY',
      message: 'Pairing service is momentarily busy. Please retry.',
    });
    return false;
  }

  let room = rooms.get(roomId);
  if (!room) {
    room = {
      id: roomId,
      host: peer,
      controller: null,
      activeVariety: activeVariety ?? 'classic-red',
      activePackSize: activePackSize ?? '3-pack',
      createdAt: now,
      lastActivityAt: now,
    };
    rooms.set(roomId, room);
  } else {
    if (room.host && room.host.id !== peer.id) {
      closePeer(room.host, 'Replaced by refreshed host session');
    }
    room.host = peer;
    if (activeVariety) room.activeVariety = activeVariety;
    if (activePackSize) room.activePackSize = activePackSize;
    room.lastActivityAt = now;
  }

  const controllerAlive = isPeerOpen(room.controller);
  sendJson(peer, {
    type: 'room:ready',
    roomId: room.id,
    controllerConnected: controllerAlive,
  });

  if (controllerAlive && room.controller) {
    sendJson(room.controller, {
      type: 'presence:update',
      controllerConnected: true,
      hostConnected: true,
    });
    sendJson(room.controller, {
      type: 'stage:variety',
      varietyId: room.activeVariety,
    });
    sendJson(room.controller, {
      type: 'stage:pack-size',
      packSize: room.activePackSize,
    });
  }
  return true;
}

function joinControllerPeer(roomId: string, peer: RemotePeer): boolean {
  pruneIdleRooms();
  const now = Date.now();
  const room = rooms.get(roomId);
  const hostAlive = Boolean(room && isPeerOpen(room.host));
  const recentlyCreated = Boolean(room && now - room.lastActivityAt < ROOM_PENDING_GRACE_MS);

  if (!room || (!hostAlive && !recentlyCreated)) {
    sendJson(peer, {
      type: 'error',
      code: 'ROOM_NOT_FOUND',
      message: 'That pairing code was not found. Check the code on your main screen.',
    });
    return false;
  }

  if (room.controller && room.controller.id !== peer.id) {
    closePeer(room.controller, 'Replaced by another controller');
  }
  room.controller = peer;
  room.lastActivityAt = now;

  sendJson(peer, {
    type: 'controller:joined',
    roomId: room.id,
    activeVariety: room.activeVariety,
    activePackSize: room.activePackSize,
  });

  if (hostAlive && room.host) {
    sendJson(room.host, {
      type: 'presence:update',
      controllerConnected: true,
      hostConnected: true,
    });
  }
  return true;
}

function detachPeer(roomId: string | null, role: 'host' | 'controller' | null, peerId: string): void {
  if (!roomId || !role) return;
  const room = rooms.get(roomId);
  if (!room) return;

  if (role === 'controller' && room.controller?.id === peerId) {
    room.controller = null;
    room.lastActivityAt = Date.now();
    sendJson(room.host, {
      type: 'presence:update',
      controllerConnected: false,
      hostConnected: isPeerOpen(room.host),
    });
  } else if (role === 'host' && room.host?.id === peerId) {
    room.host = null;
    room.lastActivityAt = Date.now();
    sendJson(room.controller, {
      type: 'presence:update',
      controllerConnected: isPeerOpen(room.controller),
      hostConnected: false,
    });
  }
}

function relaySignalMessage(
  msg: RemoteClientMessage,
  expectedRole?: 'host' | 'controller',
  senderPeerId?: string,
): boolean {
  const room = rooms.get(msg.roomId);
  if (!room) return false;
  room.lastActivityAt = Date.now();

  if (msg.type === 'host:variety') {
    if (expectedRole && expectedRole !== 'host') return false;
    if (senderPeerId && room.host?.id !== senderPeerId) return false;
    room.activeVariety = msg.varietyId;
    sendJson(room.controller, {
      type: 'stage:variety',
      varietyId: msg.varietyId,
    });
    return true;
  }

  if (msg.type === 'host:pack-size') {
    if (expectedRole && expectedRole !== 'host') return false;
    if (senderPeerId && room.host?.id !== senderPeerId) return false;
    room.activePackSize = msg.packSize;
    sendJson(room.controller, {
      type: 'stage:pack-size',
      packSize: msg.packSize,
    });
    return true;
  }

  if (expectedRole && expectedRole !== 'controller') return false;
  if (senderPeerId && room.controller?.id !== senderPeerId) return false;

  switch (msg.type) {
    case 'controller:tilt':
      sendJson(room.host, {
        type: 'stage:tilt',
        beta: msg.beta,
        gamma: msg.gamma,
      });
      return true;
    case 'controller:drag':
      sendJson(room.host, {
        type: 'stage:drag',
        dx: msg.dx,
        dy: msg.dy,
      });
      return true;
    case 'controller:swipe':
      sendJson(room.host, {
        type: 'stage:swipe',
        direction: msg.direction,
      });
      return true;
    case 'controller:variety':
      room.activeVariety = msg.varietyId;
      sendJson(room.host, {
        type: 'stage:variety',
        varietyId: msg.varietyId,
      });
      return true;
    case 'controller:pack-size':
      room.activePackSize = msg.packSize;
      sendJson(room.host, {
        type: 'stage:pack-size',
        packSize: msg.packSize,
      });
      return true;
    case 'controller:add-to-cart':
      sendJson(room.host, {
        type: 'stage:add-to-cart',
        varietyId: msg.varietyId,
        packSize: msg.packSize,
      });
      return true;
    case 'controller:recenter':
      sendJson(room.host, { type: 'stage:recenter' });
      return true;
    default:
      return false;
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', true);
  app.use(express.json({ limit: '16kb' }));

  // Generate and pre-register a pairing room immediately so fast phone scans never race host:join
  app.get('/api/remote/new-room', (_req, res) => {
    pruneIdleRooms();
    const roomId = generateRoomCode();
    const now = Date.now();
    if (rooms.size < MAX_ROOMS) {
      rooms.set(roomId, {
        id: roomId,
        host: null,
        controller: null,
        activeVariety: 'classic-red',
        activePackSize: '3-pack',
        createdAt: now,
        lastActivityAt: now,
      });
    }
    res.setHeader('Cache-Control', 'no-store');
    res.json({ roomId });
  });

  // Real-time Server-Sent Events (SSE) transport fallback that works across all HTTPS proxies
  app.get('/api/remote/stream', (req, res) => {
    const rawRoom = typeof req.query.roomId === 'string' ? req.query.roomId : '';
    const roomId = normalizeRoomCode(rawRoom);
    const roleParam = req.query.role === 'host' ? 'host' : req.query.role === 'controller' ? 'controller' : null;
    const activeVariety = isValidVarietyId(req.query.activeVariety)
      ? req.query.activeVariety
      : undefined;
    const activePackSize = isValidPackSize(req.query.activePackSize)
      ? req.query.activePackSize
      : undefined;

    if (!isValidRoomCode(roomId) || !roleParam) {
      res.status(400).json({ error: 'Invalid room code or role' });
      return;
    }

    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();
    res.write(': connected\n\n');

    const peerId = generatePeerId();
    const heartbeat = setInterval(() => {
      if (!res.writableEnded && !res.destroyed) {
        try {
          res.write(': ping\n\n');
        } catch {
          // Ignore closed stream
        }
      }
    }, 15_000);
    heartbeat.unref();

    const peer: RemotePeer = { kind: 'sse', res, id: peerId, heartbeat };

    const joined =
      roleParam === 'host'
        ? joinHostPeer(roomId, peer, activeVariety, activePackSize)
        : joinControllerPeer(roomId, peer);

    if (!joined) {
      clearInterval(heartbeat);
      res.end();
      return;
    }

    req.on('close', () => {
      clearInterval(heartbeat);
      detachPeer(roomId, roleParam, peerId);
    });
  });

  // Low-latency HTTP signal endpoint used seamlessly when WebSocket upgrades are unavailable
  app.post('/api/remote/signal', (req, res) => {
    const rawBody = typeof req.body === 'string' ? req.body : JSON.stringify(req.body ?? {});
    const msg = parseRemoteMessage(rawBody);
    if (!msg) {
      res.status(400).json({ ok: false, error: 'Invalid remote command' });
      return;
    }
    if (msg.type === 'host:join' || msg.type === 'controller:join') {
      res.status(400).json({ ok: false, error: 'Use stream or WebSocket to join a room' });
      return;
    }
    const relayed = relaySignalMessage(msg);
    res.status(relayed ? 200 : 404).json({ ok: relayed });
  });

  const server = http.createServer(app);

  // Real-time WebSocket relay for phone-to-desktop 3D packaging control
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 2048,
  });

  const wsHeartbeatTimer = setInterval(() => {
    wss.clients.forEach((client) => {
      if (client.readyState === WebSocket.OPEN) {
        try {
          client.ping();
        } catch {
          // Ignore broken socket
        }
      }
    });
  }, 20_000);
  wsHeartbeatTimer.unref();

  const cleanupTimer = setInterval(pruneIdleRooms, 60_000);
  cleanupTimer.unref();

  wss.on('connection', (ws: WebSocket) => {
    const peerId = generatePeerId();
    const peer: RemotePeer = { kind: 'ws', ws, id: peerId };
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
        if (joinHostPeer(msg.roomId, peer, msg.activeVariety, msg.activePackSize)) {
          joinedRoomId = msg.roomId;
          role = 'host';
        }
        return;
      }

      if (msg.type === 'controller:join') {
        if (joinControllerPeer(msg.roomId, peer)) {
          joinedRoomId = msg.roomId;
          role = 'controller';
        }
        return;
      }

      if (!role || !joinedRoomId || msg.roomId !== joinedRoomId) return;
      relaySignalMessage(msg, role, peerId);
    });

    ws.on('close', () => {
      detachPeer(joinedRoomId, role, peerId);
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
