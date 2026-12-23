import 'dotenv/config';
import express from 'express';
import http from 'http';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';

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

  type GenerateMode = 'text-from-idea' | 'song-from-idea' | 'song-from-text';

  const getGeminiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) return null;
    return new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  };

  app.post('/api/ai/generate', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Clé API Gemini absente. Vérifiez la configuration dans Settings > Secrets puis réessayez.',
      });
      return;
    }

    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const mode = body.mode as GenerateMode;
    if (mode !== 'text-from-idea' && mode !== 'song-from-idea' && mode !== 'song-from-text') {
      res.status(400).json({ error: 'Mode de création invalide.' });
      return;
    }

    const prompt = typeof body.prompt === 'string' ? body.prompt.trim().slice(0, 4000) : '';
    const sourceText =
      typeof body.sourceText === 'string' ? body.sourceText.trim().slice(0, 12000) : '';
    const style = typeof body.style === 'string' ? body.style.trim().slice(0, 80) : '';
    const mood = typeof body.mood === 'string' ? body.mood.trim().slice(0, 80) : '';
    const length =
      body.length === 'short' || body.length === 'medium' || body.length === 'long'
        ? body.length
        : 'medium';
    const includeChords = Boolean(body.includeChords);
    const targetCategory =
      body.targetCategory === 'discours' || body.targetCategory === 'animation'
        ? body.targetCategory
        : 'discours';
    const requestedKey = typeof body.musicalKey === 'string' ? body.musicalKey.trim().slice(0, 16) : '';

    if (mode === 'song-from-text' && !sourceText) {
      res.status(400).json({
        error: 'Veuillez saisir ou sélectionner un texte source à transformer en chanson.',
      });
      return;
    }
    if ((mode === 'text-from-idea' || mode === 'song-from-idea') && !prompt) {
      res.status(400).json({ error: 'Veuillez décrire votre idée ou votre thème.' });
      return;
    }

    const lengthLabel =
      length === 'short'
        ? 'court (env. 1 à 2 minutes)'
        : length === 'long'
          ? 'long et développé (env. 4 à 5 minutes)'
          : 'moyen et équilibré (env. 2 min 30 à 3 min 30)';

    const chordInstruction = includeChords
      ? `Ajoute des accords en notation internationale ChordPro directement avant les syllabes concernées entre crochets (ex. [Am], [G], [C], [F], [D/F#]). Utilise uniquement des accords musicaux standards (pas de notations françaises comme [Lam] ou [Sol]). N'écris pas d'accords sur les balises de section.${requestedKey ? ` Tonalité souhaitée : ${requestedKey}.` : ''}`
      : `N'inclus AUCUN accord musical entre crochets.`;

    let systemInstruction = '';
    let userInput = '';

    if (mode === 'text-from-idea') {
      systemInstruction = `Tu es un auteur-orateur francophone spécialisé dans les textes prêts à lire sur téléprompteur.
Écris toujours en français naturel, fluide, rythmé pour l'oral (phrases claires, respiration agréable, impact scénique).
Structure le texte avec des balises de section sur leur propre ligne entre crochets (ex. [Introduction], [Idée clé], [Transition], [Conclusion]).
N'utilise pas de markdown (*, **, #) ni de puces. Sépare les paragraphes par une ligne vide.
Réponds uniquement en JSON valide respectant le schéma fourni.
Le champ category doit être "${targetCategory}". Le champ bpm doit être 0.`;

      userInput = `Idée / sujet : ${prompt}
Type : ${targetCategory === 'animation' ? 'Animation / présentation de scène' : 'Discours'}
Ambiance / ton : ${mood || 'Chaleureux et captivant'}
Format / longueur : ${lengthLabel}
${style ? `Style particulier : ${style}` : ''}`;
    } else if (mode === 'song-from-idea') {
      systemInstruction = `Tu es un auteur-compositeur francophone de haut niveau.
Écris des paroles originales en français, chantables, avec des rimes naturelles, un vrai sens rythmique et un refrain mémorable.
Structure obligatoirement la chanson avec des balises de section seules sur leur ligne entre crochets : [Intro], [Couplet 1], [Refrain], [Couplet 2], [Refrain], [Pont], [Refrain], [Outro] (adaptées à la longueur demandée).
${chordInstruction}
N'utilise pas de markdown (*, **, #). Sépare chaque section par une ligne vide.
Réponds uniquement en JSON valide respectant le schéma fourni.
Le champ category doit être "chanson". Le champ bpm doit être un entier réaliste (ex. 72 à 140) adapté au style.`;

      userInput = `Thème / idée de la chanson : ${prompt}
Style musical : ${style || 'Variété française'}
Ambiance / émotion : ${mood || 'Émouvante et sincère'}
Format / longueur : ${lengthLabel}`;
    } else {
      systemInstruction = `Tu es un auteur-compositeur francophone expert en adaptation poétique et musicale.
Transforme le texte fourni en une véritable chanson originale en français, fidèle au message, aux images et à l'émotion d'origine, mais entièrement réécrite pour être chantée (vers cadencés, rimes naturelles, refrain accrocheur).
Structure obligatoirement la chanson avec des balises de section seules sur leur ligne entre crochets : [Couplet 1], [Refrain], [Couplet 2], [Refrain], [Pont], [Refrain], [Outro].
${chordInstruction}
N'utilise pas de markdown (*, **, #). Sépare chaque section par une ligne vide.
Réponds uniquement en JSON valide respectant le schéma fourni.
Le champ category doit être "chanson". Le champ bpm doit être un entier réaliste (ex. 72 à 140) adapté au style.`;

      userInput = `Texte source à transformer en chanson :
"""
${sourceText}
"""
${prompt ? `Consignes complémentaires : ${prompt}\n` : ''}Style musical : ${style || 'Chanson française / Pop acoustique'}
Ambiance / émotion : ${mood || 'Fidèle au texte source'}
Format / longueur : ${lengthLabel}`;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        store: false,
        system_instruction: systemInstruction,
        input: userInput,
        generation_config: {
          thinking_level: 'low',
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              title: {
                type: 'string',
                description: 'Titre court et évocateur en français.',
              },
              author: {
                type: 'string',
                description: 'Courte mention du style ou contexte (ex. Ballade pop, Discours de bienvenue).',
              },
              category: {
                type: 'string',
                enum: ['chanson', 'discours', 'animation'],
              },
              bpm: {
                type: 'integer',
                description: 'Tempo BPM conseillé pour une chanson (0 pour un texte parlé).',
              },
              content: {
                type: 'string',
                description:
                  'Contenu complet prêt à afficher dans le téléprompteur avec balises [Section] et accords ChordPro éventuels.',
              },
            },
            required: ['title', 'category', 'bpm', 'content'],
          },
        },
      });

      const raw = interaction.output_text?.trim();
      if (!raw) {
        res.status(502).json({
          error: 'Le service de génération n’a retourné aucun contenu. Réessayez.',
        });
        return;
      }

      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(raw) as Record<string, unknown>;
      } catch {
        res.status(502).json({
          error: 'Réponse reçue dans un format inattendu. Veuillez réessayer.',
        });
        return;
      }

      const title =
        typeof parsed.title === 'string' && parsed.title.trim()
          ? parsed.title.trim().slice(0, 140)
          : mode === 'text-from-idea'
            ? 'Nouveau texte'
            : 'Nouvelle chanson';
      const author =
        typeof parsed.author === 'string' ? parsed.author.trim().slice(0, 120) : style || '';
      const category =
        mode === 'text-from-idea'
          ? parsed.category === 'animation'
            ? 'animation'
            : 'discours'
          : 'chanson';
      const bpmRaw = typeof parsed.bpm === 'number' && Number.isFinite(parsed.bpm) ? Math.round(parsed.bpm) : 0;
      const bpm = category === 'chanson' ? (bpmRaw >= 40 && bpmRaw <= 220 ? bpmRaw : 96) : undefined;
      const content = typeof parsed.content === 'string' ? parsed.content.trim() : '';

      if (!content) {
        res.status(502).json({ error: 'Le texte généré est vide. Veuillez réessayer.' });
        return;
      }

      res.json({ title, author, category, bpm, content });
    } catch (err: unknown) {
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const detail = err instanceof Error ? err.message : 'Erreur inconnue';
      console.error('[/api/ai/generate] Error:', status, detail);

      if (status === 429) {
        res.status(429).json({
          error: 'Limite de requêtes atteinte momentanément. Patientez quelques secondes puis réessayez.',
        });
        return;
      }
      if (status === 401 || status === 403) {
        res.status(status).json({
          error: 'Accès refusé au service de génération. Vérifiez votre clé dans Settings > Secrets.',
        });
        return;
      }
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `Impossible de générer le contenu (${detail.slice(0, 160)}).`,
      });
    }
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
