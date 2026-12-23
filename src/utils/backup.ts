import { PartitionPage, PromptDocument, PromptSettings, ShowPlaylist } from '../types';
import { loadPartitionPages, savePartitionPages } from './partitionStore';
import {
  base64ToUint8Array,
  loadGuitarProFile,
  saveGuitarProFile,
  uint8ArrayToBase64,
} from './guitarProStore';

export interface LibraryBackup {
  version: 1;
  exportedAt: string;
  documents: PromptDocument[];
  setlist: string[];
  playlists?: ShowPlaylist[];
  activePlaylistId?: string;
  settings: PromptSettings;
  partitions: Record<string, PartitionPage[]>;
  guitarProFiles?: Record<string, string>;
}

export async function exportFullBackup(
  documents: PromptDocument[],
  setlist: string[],
  settings: PromptSettings,
  playlists?: ShowPlaylist[],
  activePlaylistId?: string
): Promise<void> {
  const partitions: Record<string, PartitionPage[]> = {};
  const guitarProFiles: Record<string, string> = {};

  for (const doc of documents) {
    if (doc.kind === 'partition') {
      const pages = await loadPartitionPages(doc.id);
      if (pages.length > 0) {
        partitions[doc.id] = pages;
      }
    } else if (doc.kind === 'guitarpro') {
      const bytes = await loadGuitarProFile(doc.id);
      if (bytes && bytes.length > 0) {
        guitarProFiles[doc.id] = uint8ArrayToBase64(bytes);
      }
    }
  }

  const backup: LibraryBackup = {
    version: 1,
    exportedAt: new Date().toISOString(),
    documents,
    setlist,
    playlists,
    activePlaylistId,
    settings,
    partitions,
    guitarProFiles,
  };

  const blob = new Blob([JSON.stringify(backup)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const dateStr = new Date().toISOString().slice(0, 10);
  a.href = url;
  a.download = `teleprompteur-pro-sauvegarde-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export async function importFullBackup(file: File): Promise<LibraryBackup> {
  const raw = await file.text();
  const parsed = JSON.parse(raw) as Partial<LibraryBackup>;
  if (!parsed || !Array.isArray(parsed.documents) || parsed.documents.length === 0) {
    throw new Error('Ce fichier ne semble pas être une sauvegarde Téléprompteur Pro valide.');
  }

  const partitions =
    parsed.partitions && typeof parsed.partitions === 'object' ? parsed.partitions : {};

  for (const [docId, pages] of Object.entries(partitions)) {
    if (Array.isArray(pages) && pages.length > 0) {
      await savePartitionPages(docId, pages);
    }
  }

  const guitarProFiles =
    parsed.guitarProFiles && typeof parsed.guitarProFiles === 'object'
      ? parsed.guitarProFiles
      : {};

  for (const [docId, base64] of Object.entries(guitarProFiles)) {
    if (typeof base64 === 'string' && base64.length > 0) {
      await saveGuitarProFile(docId, base64ToUint8Array(base64));
    }
  }

  return {
    version: 1,
    exportedAt:
      typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    documents: parsed.documents as PromptDocument[],
    setlist: Array.isArray(parsed.setlist) ? parsed.setlist : [],
    playlists: Array.isArray(parsed.playlists) ? parsed.playlists : undefined,
    activePlaylistId:
      typeof parsed.activePlaylistId === 'string' ? parsed.activePlaylistId : undefined,
    settings: parsed.settings as PromptSettings,
    partitions,
    guitarProFiles,
  };
}
