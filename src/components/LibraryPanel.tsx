import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  GripVertical,
  ListMusic,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import { DocumentCategory, PromptDocument, ShowPlaylist } from '../types';
import {
  countWords,
  estimateDocSeconds,
  estimateReadingTime,
  formatDurationTotal,
} from '../utils/scriptParser';
import { stripChords } from '../utils/chordPro';

interface LibraryPanelProps {
  documents: PromptDocument[];
  playlists: ShowPlaylist[];
  activePlaylist: ShowPlaylist;
  activeDocId: string;
  initialSection?: 'all' | 'playlists';
  onSelect: (docId: string) => void;
  onCreateNew: () => void;
  onOpenCreation: () => void;
  onOpenImport: () => void;
  onDuplicate: (docId: string) => void;
  onDelete: (docId: string) => void;
  onSelectPlaylist: (playlistId: string) => void;
  onCreatePlaylist: (name: string, notes?: string) => void;
  onUpdatePlaylist: (playlistId: string, patch: Partial<Pick<ShowPlaylist, 'name' | 'notes'>>) => void;
  onDuplicatePlaylist: (playlistId: string) => void;
  onDeletePlaylist: (playlistId: string) => void;
  onToggleInPlaylist: (docId: string) => void;
  onAddToPlaylist: (docId: string) => void;
  onMovePlaylistItem: (docId: string, direction: -1 | 1) => void;
  onReorderPlaylistItems: (fromIndex: number, toIndex: number) => void;
  onClearPlaylist: () => void;
  onLaunchPlaylist: () => void;
  autoAdvanceEnabled: boolean;
  autoAdvanceDelay: number;
  onToggleAutoAdvance: (enabled: boolean) => void;
  onChangeAutoAdvanceDelay: (seconds: number) => void;
  onExportBackup: () => void;
  onImportBackup: (file: File) => void;
}

const CATEGORY_LABELS: Record<'all' | DocumentCategory, string> = {
  all: 'Tout',
  chanson: 'Chansons',
  partition: 'Partitions',
  discours: 'Discours',
  animation: 'Animations',
};

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  documents,
  playlists,
  activePlaylist,
  activeDocId,
  initialSection = 'all',
  onSelect,
  onCreateNew,
  onOpenCreation,
  onOpenImport,
  onDuplicate,
  onDelete,
  onSelectPlaylist,
  onCreatePlaylist,
  onUpdatePlaylist,
  onDuplicatePlaylist,
  onDeletePlaylist,
  onToggleInPlaylist,
  onAddToPlaylist,
  onMovePlaylistItem,
  onReorderPlaylistItems,
  onClearPlaylist,
  onLaunchPlaylist,
  autoAdvanceEnabled,
  autoAdvanceDelay,
  onToggleAutoAdvance,
  onChangeAutoAdvanceDelay,
  onExportBackup,
  onImportBackup,
}) => {
  const [section, setSection] = useState<'all' | 'playlists'>(initialSection);
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | DocumentCategory>('all');
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistNotes, setNewPlaylistNotes] = useState('');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [addDocId, setAddDocId] = useState('');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const playlistDocs = useMemo(
    () =>
      activePlaylist.docIds
        .map((id) => documents.find((d) => d.id === id))
        .filter((d): d is PromptDocument => Boolean(d)),
    [documents, activePlaylist.docIds]
  );

  const availableToAdd = useMemo(
    () => documents.filter((d) => !activePlaylist.docIds.includes(d.id)),
    [documents, activePlaylist.docIds]
  );

  const totalShowSeconds = useMemo(
    () => playlistDocs.reduce((sum, doc) => sum + estimateDocSeconds(doc), 0),
    [playlistDocs]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return documents
      .filter((doc) => (filter === 'all' ? true : doc.category === filter))
      .filter(
        (doc) =>
          !q ||
          doc.title.toLowerCase().includes(q) ||
          doc.author.toLowerCase().includes(q) ||
          doc.content.toLowerCase().includes(q)
      )
      .sort((a, b) => b.updatedAt - a.updatedAt);
  }, [documents, filter, query]);

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPlaylistName.trim();
    if (!trimmed) return;
    onCreatePlaylist(trimmed, newPlaylistNotes.trim());
    setNewPlaylistName('');
    setNewPlaylistNotes('');
    setCreatingPlaylist(false);
  };

  return (
    <div className="space-y-6">
      <input
        ref={backupInputRef}
        type="file"
        accept=".json,application/json"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) onImportBackup(file);
          e.target.value = '';
        }}
      />

      {/* Header & actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">
            Bibliothèque & Playlists
          </h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            {documents.length} {documents.length > 1 ? 'éléments' : 'élément'} · {playlists.length}{' '}
            playlist{playlists.length > 1 ? 's' : ''} de spectacle
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C303B] bg-[#16181D] px-3 py-2 text-xs font-medium text-[#D4D4D8] hover:bg-[#1C1F26] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Exporter toute la bibliothèque, les playlists et les partitions en fichier .json"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Sauvegarder</span>
          </button>
          <button
            type="button"
            onClick={() => backupInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C303B] bg-[#16181D] px-3 py-2 text-xs font-medium text-[#D4D4D8] hover:bg-[#1C1F26] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Restaurer une sauvegarde .json"
          >
            <Upload className="h-3.5 w-3.5" />
            <span>Restaurer</span>
          </button>
          <button
            type="button"
            onClick={onOpenCreation}
            className="inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-2 text-sm font-medium text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>Créer</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 rounded-lg border border-[#343946] bg-[#1C1F26] px-4 py-2 text-sm font-medium text-[#F4F4F5] hover:bg-[#262A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-amber-400" />
            <span>Importer</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] px-4 py-2 text-sm font-semibold text-[#0E0F12] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nouveau texte</span>
          </button>
        </div>
      </div>

      {/* Primary Library vs Playlists switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-[#262932] bg-[#16181D] p-1">
          <button
            type="button"
            onClick={() => setSection('all')}
            className={`rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              section === 'all' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Tous les fichiers ({documents.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('playlists')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              section === 'playlists'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <ListMusic className="h-3.5 w-3.5" />
            <span>Playlists / Spectacles ({playlists.length})</span>
          </button>
        </div>

        {section === 'playlists' && (
          <button
            type="button"
            onClick={() => setCreatingPlaylist((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-3.5 py-2 text-xs font-semibold text-[#0E0F12] hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Nouvelle playlist</span>
          </button>
        )}
      </div>

      {section === 'playlists' ? (
        <div className="grid gap-5 lg:grid-cols-[270px_1fr]">
          {/* Left column: list of playlists / shows */}
          <div className="space-y-3">
            {creatingPlaylist && (
              <form
                onSubmit={handleCreatePlaylistSubmit}
                className="space-y-2.5 rounded-xl border border-amber-500/40 bg-[#16181D] p-3.5"
              >
                <input
                  type="text"
                  autoFocus
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Nom du spectacle (ex. : Concert Samedi)"
                  className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-xs text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                />
                <input
                  type="text"
                  value={newPlaylistNotes}
                  onChange={(e) => setNewPlaylistNotes(e.target.value)}
                  placeholder="Date / lieu (optionnel)"
                  className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-xs text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                />
                <div className="flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setCreatingPlaylist(false)}
                    className="rounded px-2.5 py-1 text-xs text-[#A1A1AA] hover:text-white cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={!newPlaylistName.trim()}
                    className="rounded-md bg-amber-500 px-3 py-1 text-xs font-semibold text-[#0E0F12] hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                  >
                    Créer
                  </button>
                </div>
              </form>
            )}

            <div className="divide-y divide-[#232630] overflow-hidden rounded-xl border border-[#262932] bg-[#16181D]">
              {playlists.map((pl) => {
                const isSelected = pl.id === activePlaylist.id;
                const validCount = pl.docIds.filter((id) =>
                  documents.some((d) => d.id === id)
                ).length;
                return (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => onSelectPlaylist(pl.id)}
                    className={`flex w-full items-start justify-between gap-2 px-4 py-3.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-amber-500/10' : 'hover:bg-[#1C1F26]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <p
                        className={`truncate text-sm font-semibold ${
                          isSelected ? 'text-amber-300' : 'text-white'
                        }`}
                      >
                        {pl.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-[#A1A1AA] tabular-nums">
                        {validCount} morceau{validCount > 1 ? 'x' : ''}
                        {pl.notes ? ` · ${pl.notes}` : ''}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Right column: active playlist organizer */}
          <div className="space-y-4">
            {/* Playlist header / metadata editor */}
            <div className="space-y-3 rounded-xl border border-[#262932] bg-[#16181D] p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1 space-y-2">
                  <input
                    type="text"
                    value={activePlaylist.name}
                    onChange={(e) =>
                      onUpdatePlaylist(activePlaylist.id, { name: e.target.value })
                    }
                    className="w-full max-w-md rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-lg font-bold text-white outline-none hover:border-[#2C303B] focus:border-amber-500 focus:bg-[#0E0F12]"
                    aria-label="Nom de la playlist"
                  />
                  <input
                    type="text"
                    value={activePlaylist.notes || ''}
                    onChange={(e) =>
                      onUpdatePlaylist(activePlaylist.id, { notes: e.target.value })
                    }
                    placeholder="Ajouter une date, une salle ou une note pour ce spectacle…"
                    className="w-full max-w-md rounded-lg border border-transparent bg-transparent px-1 py-0.5 text-xs text-[#A1A1AA] placeholder-[#71717A] outline-none hover:border-[#2C303B] focus:border-amber-500 focus:bg-[#0E0F12] focus:text-white"
                    aria-label="Note ou date du spectacle"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={playlistDocs.length === 0}
                    onClick={onLaunchPlaylist}
                    className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0E0F12] hover:bg-amber-400 disabled:opacity-40 cursor-pointer"
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Lancer le spectacle</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onDuplicatePlaylist(activePlaylist.id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2C303B] bg-[#1C1F26] text-[#D4D4D8] hover:bg-[#262A34] hover:text-white cursor-pointer"
                    title="Dupliquer cette playlist"
                    aria-label="Dupliquer cette playlist"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={playlists.length <= 1}
                    onClick={() => onDeletePlaylist(activePlaylist.id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#2C303B] bg-[#1C1F26] text-[#A1A1AA] hover:bg-red-500/15 hover:text-red-400 disabled:opacity-30 disabled:pointer-events-none cursor-pointer"
                    title="Supprimer cette playlist"
                    aria-label="Supprimer cette playlist"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#232630] pt-3 text-xs text-[#A1A1AA]">
                <label className="inline-flex items-center gap-2 text-[#D4D4D8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoAdvanceEnabled}
                    onChange={(e) => onToggleAutoAdvance(e.target.checked)}
                    className="h-3.5 w-3.5 accent-amber-500 cursor-pointer"
                  />
                  <span>Enchaîner automatiquement les morceaux</span>
                </label>
                {autoAdvanceEnabled && (
                  <div className="inline-flex items-center gap-2">
                    <span>Pause :</span>
                    <div className="inline-flex items-center rounded-md border border-[#2C303B] bg-[#0E0F12] p-0.5">
                      {[0, 3, 5, 10].map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => onChangeAutoAdvanceDelay(sec)}
                          className={`rounded px-2 py-0.5 font-mono transition-colors cursor-pointer ${
                            autoAdvanceDelay === sec
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'text-[#A1A1AA] hover:text-white'
                          }`}
                        >
                          {sec} s
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#232630] pt-3 text-xs text-[#A1A1AA]">
                <span className="tabular-nums">
                  {playlistDocs.length} morceau{playlistDocs.length > 1 ? 'x' : ''} · Durée totale
                  estimée :{' '}
                  <span className="font-semibold text-[#F4F4F5]">
                    {formatDurationTotal(totalShowSeconds)}
                  </span>
                </span>

                <div className="flex flex-wrap items-center gap-2">
                  {availableToAdd.length > 0 && (
                    <div className="flex items-center gap-1.5">
                      <select
                        value={addDocId}
                        onChange={(e) => setAddDocId(e.target.value)}
                        className="max-w-[200px] rounded-lg border border-[#2C303B] bg-[#0E0F12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500 cursor-pointer"
                        aria-label="Choisir un morceau à ajouter"
                      >
                        <option value="">+ Ajouter un morceau…</option>
                        {availableToAdd.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </select>
                      {addDocId && (
                        <button
                          type="button"
                          onClick={() => {
                            onAddToPlaylist(addDocId);
                            setAddDocId('');
                          }}
                          className="rounded-lg bg-[#262932] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#343946] cursor-pointer"
                        >
                          Ajouter
                        </button>
                      )}
                    </div>
                  )}

                  {playlistDocs.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearPlaylist}
                      className="text-xs font-medium text-[#A1A1AA] hover:text-red-400 cursor-pointer"
                    >
                      Vider
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Ordered tracklist with drag-and-drop */}
            {playlistDocs.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#2C303B] bg-[#16181D]/60 px-6 py-14 text-center">
                <ListMusic className="mx-auto h-9 w-9 text-amber-400" />
                <p className="mt-3 text-base font-medium text-white">
                  Cette playlist est encore vide
                </p>
                <p className="mt-1 text-sm text-[#A1A1AA]">
                  Utilisez le menu « + Ajouter un morceau… » ci-dessus ou cliquez sur « + Playlist »
                  dans la bibliothèque.
                </p>
              </div>
            ) : (
              <div className="divide-y divide-[#232630] overflow-hidden rounded-xl border border-[#262932] bg-[#16181D]">
                {playlistDocs.map((doc, idx) => {
                  const isActive = doc.id === activeDocId;
                  const isPartition = doc.kind === 'partition';
                  const isGuitarPro = doc.kind === 'guitarpro';
                  const isDragOver = dragOverIndex === idx && dragIndex !== idx;

                  return (
                    <div
                      key={`${doc.id}-${idx}`}
                      draggable
                      onDragStart={() => setDragIndex(idx)}
                      onDragOver={(e) => {
                        e.preventDefault();
                        if (dragOverIndex !== idx) setDragOverIndex(idx);
                      }}
                      onDragLeave={() => setDragOverIndex(null)}
                      onDrop={() => {
                        if (dragIndex !== null && dragIndex !== idx) {
                          onReorderPlaylistItems(dragIndex, idx);
                        }
                        setDragIndex(null);
                        setDragOverIndex(null);
                      }}
                      onDragEnd={() => {
                        setDragIndex(null);
                        setDragOverIndex(null);
                      }}
                      onClick={() => onSelect(doc.id)}
                      className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 px-4 py-3.5 transition-colors cursor-pointer ${
                        isDragOver
                          ? 'border-t-2 border-amber-500 bg-amber-500/12'
                          : isActive
                            ? 'bg-amber-500/8'
                            : 'hover:bg-[#1C1F26]'
                      }`}
                    >
                      <div className="flex min-w-0 flex-1 items-center gap-3">
                        <GripVertical
                          className="h-4 w-4 shrink-0 text-[#52525B] cursor-grab"
                          aria-hidden="true"
                        />
                        <span className="w-7 text-center font-mono text-sm font-semibold text-amber-400 tabular-nums">
                          {String(idx + 1).padStart(2, '0')}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                            <span>{isGuitarPro ? 'Guitar Pro' : CATEGORY_LABELS[doc.category]}</span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {isGuitarPro
                                ? `${doc.trackCount || 1} piste${(doc.trackCount || 1) > 1 ? 's' : ''}`
                                : isPartition
                                  ? `${doc.pageCount || 1} page${(doc.pageCount || 1) > 1 ? 's' : ''}`
                                  : estimateReadingTime(stripChords(doc.content))}
                            </span>
                            {isActive && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="font-medium text-amber-300">À l’écran</span>
                              </>
                            )}
                          </div>
                          <h3 className="truncate text-base font-semibold text-white">
                            {doc.title}
                          </h3>
                        </div>
                      </div>

                      <div
                        className="flex items-center gap-1 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          disabled={idx === 0}
                          onClick={() => onMovePlaylistItem(doc.id, -1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#262A34] hover:text-white disabled:opacity-25 cursor-pointer"
                          title="Monter"
                          aria-label="Monter"
                        >
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === playlistDocs.length - 1}
                          onClick={() => onMovePlaylistItem(doc.id, 1)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#262A34] hover:text-white disabled:opacity-25 cursor-pointer"
                          title="Descendre"
                          aria-label="Descendre"
                        >
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onToggleInPlaylist(doc.id)}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                          title="Retirer de la playlist"
                          aria-label="Retirer de la playlist"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Filter & search bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#262932] bg-[#16181D] p-1">
              {(['all', 'chanson', 'partition', 'discours', 'animation'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilter(cat)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    filter === cat ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  {CATEGORY_LABELS[cat]}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Rechercher un titre, un artiste…"
                className="w-full rounded-lg border border-[#262932] bg-[#16181D] py-2 pl-9 pr-3 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500/70"
              />
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#2C303B] bg-[#16181D]/60 px-6 py-16 text-center">
              <p className="text-base font-medium text-white">Aucun élément trouvé</p>
              <p className="mt-1 text-sm text-[#A1A1AA]">
                Modifiez votre recherche ou importez un fichier Word, texte, ChordPro, Guitar Pro ou
                une partition PDF / image.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#232630] overflow-hidden rounded-xl border border-[#262932] bg-[#16181D]">
              {filtered.map((doc) => {
                const isActive = doc.id === activeDocId;
                const isPartition = doc.kind === 'partition';
                const isGuitarPro = doc.kind === 'guitarpro';
                const inPlaylist = activePlaylist.docIds.includes(doc.id);
                const cleanText = isPartition || isGuitarPro ? '' : stripChords(doc.content);
                const words = isPartition || isGuitarPro ? 0 : countWords(cleanText);
                const duration = isPartition || isGuitarPro ? '' : estimateReadingTime(cleanText);
                const preview = isGuitarPro
                  ? doc.author || doc.guitarProFileName || 'Tablature Guitar Pro interactive'
                  : isPartition
                    ? doc.author || 'Partition visuelle prête à défiler'
                    : cleanText
                        .replace(/\[[^\]]+\]/g, '')
                        .replace(/\s+/g, ' ')
                        .trim()
                        .slice(0, 120);

                return (
                  <div
                    key={doc.id}
                    onClick={() => onSelect(doc.id)}
                    className={`group flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 px-5 py-4 transition-colors cursor-pointer ${
                      isActive ? 'bg-amber-500/8' : 'hover:bg-[#1C1F26]'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                        <span className={isActive ? 'font-medium text-amber-400' : ''}>
                          {isGuitarPro ? 'Guitar Pro' : CATEGORY_LABELS[doc.category]}
                        </span>
                        <span aria-hidden="true">·</span>
                        {isGuitarPro ? (
                          <span className="tabular-nums">
                            {doc.trackCount || 1} piste{(doc.trackCount || 1) > 1 ? 's' : ''}
                            {doc.bpm ? ` · ${doc.bpm} BPM` : ''}
                          </span>
                        ) : isPartition ? (
                          <span className="tabular-nums">
                            {doc.pageCount || 1} page{(doc.pageCount || 1) > 1 ? 's' : ''}
                          </span>
                        ) : (
                          <>
                            <span className="tabular-nums">{words} mots</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{duration}</span>
                          </>
                        )}
                        {doc.audioName && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span>Audio</span>
                          </>
                        )}
                        {isActive && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-medium text-amber-300">À l’écran</span>
                          </>
                        )}
                      </div>
                      <h3 className="mt-1 truncate text-base font-semibold text-white">
                        {doc.title}
                      </h3>
                      <p className="mt-0.5 truncate text-sm text-[#A1A1AA]">
                        {preview || 'Document vide — cliquez pour ajouter du texte.'}
                      </p>
                    </div>

                    <div
                      className="flex items-center gap-1.5 shrink-0"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleInPlaylist(doc.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          inPlaylist
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-[#2C303B] bg-[#121419] text-[#A1A1AA] hover:text-white'
                        }`}
                        title={
                          inPlaylist
                            ? `Retirer de « ${activePlaylist.name} »`
                            : `Ajouter à « ${activePlaylist.name} »`
                        }
                      >
                        {inPlaylist ? 'Dans playlist' : '+ Playlist'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onSelect(doc.id)}
                        className="rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:bg-[#262A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        Ouvrir
                      </button>
                      <button
                        type="button"
                        onClick={() => onDuplicate(doc.id)}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#262A34] hover:text-white transition-colors cursor-pointer"
                        title="Dupliquer"
                        aria-label="Dupliquer"
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(doc.id)}
                        disabled={documents.length <= 1}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-red-500/15 hover:text-red-400 disabled:opacity-30 disabled:pointer-events-none transition-colors cursor-pointer"
                        title="Supprimer"
                        aria-label="Supprimer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </div>
  );
};
