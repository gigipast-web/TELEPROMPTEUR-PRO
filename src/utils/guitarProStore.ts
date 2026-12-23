const DB_NAME = 'teleprompteur_pro_gp_v1';
const STORE_NAME = 'gp_files';
const DB_VERSION = 1;

export const GUITAR_PRO_EXTENSIONS = [
  '.gp',
  '.gpx',
  '.gp3',
  '.gp4',
  '.gp5',
  '.gp7',
  '.gtp',
  '.musicxml',
  '.mxl',
] as const;

export const GUITAR_PRO_ACCEPT = GUITAR_PRO_EXTENSIONS.join(',');

export function getFileExtension(filename: string): string {
  const lower = filename.toLowerCase().trim();
  const dot = lower.lastIndexOf('.');
  return dot >= 0 ? lower.slice(dot) : '';
}

export function isGuitarProFile(file: File): boolean {
  const ext = getFileExtension(file.name);
  return (GUITAR_PRO_EXTENSIONS as readonly string[]).includes(ext);
}

export function isGpbFile(file: File): boolean {
  return getFileExtension(file.name) === '.gpb';
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} o`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} Ko`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} Mo`;
}

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveGuitarProFile(
  docId: string,
  data: ArrayBuffer | Uint8Array
): Promise<void> {
  const bytes = data instanceof Uint8Array ? new Uint8Array(data) : new Uint8Array(data);
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).put(bytes, docId);
    tx.oncomplete = () => {
      db.close();
      resolve();
    };
    tx.onerror = () => {
      db.close();
      reject(tx.error);
    };
  });
}

export async function loadGuitarProFile(docId: string): Promise<Uint8Array | null> {
  try {
    const db = await openDB();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(docId);
      req.onsuccess = () => {
        db.close();
        const result = req.result;
        if (result instanceof Uint8Array) {
          resolve(result);
        } else if (result instanceof ArrayBuffer) {
          resolve(new Uint8Array(result));
        } else {
          resolve(null);
        }
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

export async function deleteGuitarProFile(docId: string): Promise<void> {
  try {
    const db = await openDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(docId);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Ignore storage cleanup errors
  }
}

export function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export interface GuitarProMetadata {
  title: string;
  artist: string;
  tempo: number;
  trackCount: number;
  trackNames: string[];
  formatLabel: string;
}

export async function inspectGuitarProFile(
  file: File
): Promise<{ bytes: Uint8Array; metadata: GuitarProMetadata }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const ext = getFileExtension(file.name).replace('.', '').toUpperCase() || 'GP';
  const fallbackTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();

  const alphaTab = await import('@coderline/alphatab');
  const settings = new alphaTab.Settings();
  const score = alphaTab.importer.ScoreLoader.loadScoreFromBytes(bytes, settings);

  const trackNames = (score.tracks || []).map(
    (t, idx) => (t.name && t.name.trim()) || `Piste ${idx + 1}`
  );

  return {
    bytes,
    metadata: {
      title: score.title?.trim() || fallbackTitle || 'Tablature Guitar Pro',
      artist: score.artist?.trim() || '',
      tempo: score.tempo && score.tempo > 0 ? Math.round(score.tempo) : 120,
      trackCount: trackNames.length || 1,
      trackNames: trackNames.length > 0 ? trackNames : ['Piste 1'],
      formatLabel: ext === 'MXL' || ext === 'MUSICXML' ? `MusicXML (${ext})` : `Guitar Pro (.${ext.toLowerCase()})`,
    },
  };
}
