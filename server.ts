import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

type Role = 'controller' | 'tv';

interface SyncedClient {
  ws: WebSocket;
  role: Role;
  alive: boolean;
}

interface RoomState {
  state: Record<string, unknown> | null;
  clients: Set<SyncedClient>;
  updatedAt: number;
}

const rooms = new Map<string, RoomState>();

function sanitizeRoomId(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 12);
}

function getOrCreateRoom(roomId: string): RoomState {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      state: null,
      clients: new Set(),
      updatedAt: Date.now(),
    };
    rooms.set(roomId, room);
  }
  return room;
}

function getPresencePayload(roomId: string, room: RoomState) {
  let tvCount = 0;
  let controllerCount = 0;
  for (const client of room.clients) {
    if (client.ws.readyState === WebSocket.OPEN) {
      if (client.role === 'tv') tvCount += 1;
      else controllerCount += 1;
    }
  }
  return {
    type: 'presence:update',
    roomId,
    tvCount,
    controllerCount,
  };
}

function broadcast(room: RoomState, payload: unknown, exclude?: WebSocket) {
  const serialized = JSON.stringify(payload);
  for (const client of room.clients) {
    if (client.ws !== exclude && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(serialized);
    }
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/network-info', (_req, res) => {
    const interfaces = os.networkInterfaces();
    const lanAddresses: string[] = [];
    for (const ifaceList of Object.values(interfaces)) {
      if (!ifaceList) continue;
      for (const iface of ifaceList) {
        if (iface.family === 'IPv4' && !iface.internal) {
          lanAddresses.push(iface.address);
        }
      }
    }
    res.json({
      lanAddresses,
      port: PORT,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let activeRoomId: string | null = null;
    let activeClient: SyncedClient | null = null;

    const cleanupMembership = () => {
      if (activeRoomId && activeClient) {
        const room = rooms.get(activeRoomId);
        if (room) {
          room.clients.delete(activeClient);
          room.updatedAt = Date.now();
          broadcast(room, getPresencePayload(activeRoomId, room));
        }
      }
      activeRoomId = null;
      activeClient = null;
    };

    ws.on('pong', () => {
      if (activeClient) activeClient.alive = true;
    });

    ws.on('message', (data) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(data));
      } catch {
        return;
      }

      const type = msg.type;

      if (type === 'join') {
        const roomId = sanitizeRoomId(msg.roomId);
        if (!roomId) return;
        const role: Role = msg.role === 'tv' ? 'tv' : 'controller';

        cleanupMembership();

        const room = getOrCreateRoom(roomId);
        const client: SyncedClient = { ws, role, alive: true };
        room.clients.add(client);
        room.updatedAt = Date.now();
        activeRoomId = roomId;
        activeClient = client;

        if (room.state) {
          ws.send(
            JSON.stringify({
              type: 'state:sync',
              roomId,
              state: room.state,
            })
          );
        } else {
          ws.send(
            JSON.stringify({
              type: 'room:ready',
              roomId,
            })
          );
        }

        const presence = getPresencePayload(roomId, room);
        broadcast(room, presence);
        return;
      }

      if (!activeRoomId || !activeClient) return;
      const room = rooms.get(activeRoomId);
      if (!room) return;

      if (type === 'state:sync' && msg.state && typeof msg.state === 'object') {
        room.state = msg.state as Record<string, unknown>;
        room.updatedAt = Date.now();
        broadcast(
          room,
          {
            type: 'state:sync',
            roomId: activeRoomId,
            state: room.state,
          },
          ws
        );
        return;
      }

      if (type === 'state:patch' && msg.patch && typeof msg.patch === 'object') {
        const patch = msg.patch as Record<string, unknown>;
        room.state = {
          ...(room.state || {}),
          ...patch,
        };
        room.updatedAt = Date.now();
        broadcast(
          room,
          {
            type: 'state:patch',
            roomId: activeRoomId,
            patch,
          },
          ws
        );
        return;
      }

      if (type === 'scroll:sync' && typeof msg.scrollProgress === 'number') {
        const clamped = Math.max(0, Math.min(1, msg.scrollProgress));
        if (room.state) {
          room.state = {
            ...room.state,
            scrollProgress: clamped,
          };
        }
        room.updatedAt = Date.now();
        broadcast(
          room,
          {
            type: 'scroll:sync',
            roomId: activeRoomId,
            scrollProgress: clamped,
            activeLineIndex:
              typeof msg.activeLineIndex === 'number' ? msg.activeLineIndex : undefined,
          },
          ws
        );
        return;
      }

      if (type === 'command' && typeof msg.command === 'string') {
        room.updatedAt = Date.now();
        broadcast(
          room,
          {
            type: 'command',
            roomId: activeRoomId,
            command: msg.command,
            payload: msg.payload,
          },
          ws
        );
        return;
      }

      if (type === 'state:request') {
        if (room.state) {
          ws.send(
            JSON.stringify({
              type: 'state:sync',
              roomId: activeRoomId,
              state: room.state,
            })
          );
        }
      }
    });

    ws.on('close', cleanupMembership);
    ws.on('error', cleanupMembership);
  });

  // Periodic keep-alive ping & stale room cleanup
  const heartbeatInterval = setInterval(() => {
    const now = Date.now();
    for (const [roomId, room] of rooms.entries()) {
      for (const client of room.clients) {
        if (!client.alive) {
          client.ws.terminate();
          room.clients.delete(client);
          continue;
        }
        client.alive = false;
        client.ws.ping();
      }
      if (room.clients.size === 0 && now - room.updatedAt > 1000 * 60 * 60) {
        rooms.delete(roomId);
      }
    }
  }, 30000);

  wss.on('close', () => clearInterval(heartbeatInterval));

  if (!isProduction) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR !== 'true',
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Téléprompteur Pro server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
