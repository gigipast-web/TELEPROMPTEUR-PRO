import { DEFAULT_SETTINGS, PromptDocument, PromptSettings, ShowPlaylist } from '../types';
import { STARTER_LIBRARY } from '../data/starterLibrary';

const KEYS = {
  library: 'tp_pro_library_v1',
  activeDocId: 'tp_pro_active_doc_v1',
  settings: 'tp_pro_settings_v1',
  roomId: 'tp_pro_room_id_v1',
  setlist: 'tp_pro_setlist_v1',
  playlists: 'tp_pro_playlists_v1',
  activePlaylistId: 'tp_pro_active_playlist_v1',
};

export function loadSetlist(fallbackIds: string[] = []): string[] {
  try {
    const raw = localStorage.getItem(KEYS.setlist);
    if (!raw) return fallbackIds;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : fallbackIds;
  } catch {
    return fallbackIds;
  }
}

export function saveSetlist(ids: string[]): void {
  try {
    localStorage.setItem(KEYS.setlist, JSON.stringify(ids));
  } catch {
    // ignore
  }
}

export function loadPlaylists(fallbackDocIds: string[] = []): ShowPlaylist[] {
  try {
    const raw = localStorage.getItem(KEYS.playlists);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed
          .filter((p): p is ShowPlaylist => Boolean(p && typeof p.id === 'string' && typeof p.name === 'string'))
          .map((p) => ({
            ...p,
            docIds: Array.isArray(p.docIds) ? p.docIds.filter((id) => typeof id === 'string') : [],
            updatedAt: typeof p.updatedAt === 'number' ? p.updatedAt : Date.now(),
          }));
      }
    }
  } catch {
    // Fall back to migrating legacy single setlist
  }

  const migratedIds = loadSetlist(fallbackDocIds);
  return [
    {
      id: 'pl-default',
      name: 'Mon spectacle',
      notes: '',
      docIds: migratedIds,
      updatedAt: Date.now(),
    },
  ];
}

export function savePlaylists(playlists: ShowPlaylist[]): void {
  try {
    localStorage.setItem(KEYS.playlists, JSON.stringify(playlists));
  } catch {
    // ignore
  }
}

export function loadActivePlaylistId(fallbackId: string): string {
  try {
    return localStorage.getItem(KEYS.activePlaylistId) || fallbackId;
  } catch {
    return fallbackId;
  }
}

export function saveActivePlaylistId(id: string): void {
  try {
    localStorage.setItem(KEYS.activePlaylistId, id);
  } catch {
    // ignore
  }
}

export function loadLibrary(): PromptDocument[] {
  try {
    const raw = localStorage.getItem(KEYS.library);
    if (!raw) return STARTER_LIBRARY;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed;
    }
    return STARTER_LIBRARY;
  } catch {
    return STARTER_LIBRARY;
  }
}

export function saveLibrary(docs: PromptDocument[]): void {
  try {
    localStorage.setItem(KEYS.library, JSON.stringify(docs));
  } catch {
    // Ignore storage quota issues gracefully
  }
}

export function loadActiveDocId(fallbackId: string): string {
  try {
    return localStorage.getItem(KEYS.activeDocId) || fallbackId;
  } catch {
    return fallbackId;
  }
}

export function saveActiveDocId(id: string): void {
  try {
    localStorage.setItem(KEYS.activeDocId, id);
  } catch {
    // ignore
  }
}

export function loadSettings(): PromptSettings {
  try {
    const raw = localStorage.getItem(KEYS.settings);
    if (!raw) return DEFAULT_SETTINGS;
    return {
      ...DEFAULT_SETTINGS,
      ...(JSON.parse(raw) as Partial<PromptSettings>),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: PromptSettings): void {
  try {
    localStorage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function generateRoomCode(): string {
  const digits = Math.floor(1000 + Math.random() * 9000);
  return `TV-${digits}`;
}

export function loadRoomId(): string {
  try {
    const existing = localStorage.getItem(KEYS.roomId);
    if (existing && /^TV-\d{4}$/.test(existing)) return existing;
    const created = generateRoomCode();
    localStorage.setItem(KEYS.roomId, created);
    return created;
  } catch {
    return generateRoomCode();
  }
}

export function saveRoomId(roomId: string): void {
  try {
    localStorage.setItem(KEYS.roomId, roomId);
  } catch {
    // ignore
  }
}
