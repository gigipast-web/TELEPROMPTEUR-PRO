import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  ListMusic,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { DocumentCategory, PromptDocument } from '../types';
import { countWords, estimateReadingTime } from '../utils/scriptParser';
import { stripChords } from '../utils/chordPro';

interface LibraryPanelProps {
  documents: PromptDocument[];
  setlist: string[];
  activeDocId: string;
  onSelect: (docId: string) => void;
  onCreateNew: () => void;
  onOpenImport: () => void;
  onDuplicate: (docId: string) => void;
  onDelete: (docId: string) => void;
  onToggleSetlist: (docId: string) => void;
  onMoveSetlistItem: (docId: string, direction: -1 | 1) => void;
  onClearSetlist: () => void;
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
  setlist,
  activeDocId,
  onSelect,
  onCreateNew,
  onOpenImport,
  onDuplicate,
  onDelete,
  onToggleSetlist,
  onMoveSetlistItem,
  onClearSetlist,
  onExportBackup,
  onImportBackup,
}) => {
  const [section, setSection] = useState<'all' | 'setlist'>('all');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | DocumentCategory>('all');
  const backupInputRef = useRef<HTMLInputElement | null>(null);

  const setlistDocs = useMemo(
    () =>
      setlist
        .map((id) => documents.find((d) => d.id === id))
        .filter((d): d is PromptDocument => Boolean(d)),
    [documents, setlist]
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
          <h1 className="text-2xl font-bold tracking-tight text-white">Bibliothèque & Setlist</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            {documents.length} {documents.length > 1 ? 'éléments' : 'élément'} · {setlistDocs.length} dans la setlist
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onExportBackup}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C303B] bg-[#16181D] px-3 py-2 text-xs font-medium text-[#D4D4D8] hover:bg-[#1C1F26] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title="Exporter toute la bibliothèque et les partitions en fichier .json"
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

      {/* Primary Library vs Setlist switch */}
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
            onClick={() => setSection('setlist')}
            className={`inline-flex items-center gap-1.5 rounded-md px-4 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              section === 'setlist'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            <ListMusic className="h-3.5 w-3.5" />
            <span>Setlist ({setlistDocs.length})</span>
          </button>
        </div>

        {section === 'setlist' && setlistDocs.length > 0 && (
          <button
            type="button"
            onClick={onClearSetlist}
            className="text-xs font-medium text-[#A1A1AA] hover:text-red-400 transition-colors cursor-pointer"
          >
            Vider la setlist
          </button>
        )}
      </div>

      {section === 'setlist' ? (
        setlistDocs.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#2C303B] bg-[#16181D]/60 px-6 py-16 text-center">
            <ListMusic className="mx-auto h-9 w-9 text-amber-400" />
            <p className="mt-3 text-base font-medium text-white">Votre setlist est vide</p>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Cliquez sur « + Setlist » sur vos chansons, partitions ou discours pour préparer votre ordre de passage.
            </p>
            <button
              type="button"
              onClick={() => setSection('all')}
              className="mt-5 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 cursor-pointer"
            >
              Parcourir la bibliothèque
            </button>
          </div>
        ) : (
          <div className="divide-y divide-[#232630] overflow-hidden rounded-xl border border-[#262932] bg-[#16181D]">
            {setlistDocs.map((doc, idx) => {
              const isActive = doc.id === activeDocId;
              const isPartition = doc.kind === 'partition';
              const isGuitarPro = doc.kind === 'guitarpro';
              return (
                <div
                  key={doc.id}
                  onClick={() => onSelect(doc.id)}
                  className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-4 px-5 py-4 transition-colors cursor-pointer ${
                    isActive ? 'bg-amber-500/8' : 'hover:bg-[#1C1F26]'
                  }`}
                >
                  <div className="flex min-w-0 flex-1 items-center gap-4">
                    <span className="w-7 text-center font-mono text-sm font-semibold text-amber-400 tabular-nums">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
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
                      <h3 className="truncate text-base font-semibold text-white">{doc.title}</h3>
                    </div>
                  </div>

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => onMoveSetlistItem(doc.id, -1)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#262A34] hover:text-white disabled:opacity-25 cursor-pointer"
                      title="Monter"
                      aria-label="Monter"
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === setlistDocs.length - 1}
                      onClick={() => onMoveSetlistItem(doc.id, 1)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#262A34] hover:text-white disabled:opacity-25 cursor-pointer"
                      title="Descendre"
                      aria-label="Descendre"
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleSetlist(doc.id)}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
                      title="Retirer de la setlist"
                      aria-label="Retirer de la setlist"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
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
                Modifiez votre recherche ou importez un fichier Word, texte, ChordPro ou une partition PDF / image.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#232630] overflow-hidden rounded-xl border border-[#262932] bg-[#16181D]">
              {filtered.map((doc) => {
                const isActive = doc.id === activeDocId;
                const isPartition = doc.kind === 'partition';
                const isGuitarPro = doc.kind === 'guitarpro';
                const inSetlist = setlist.includes(doc.id);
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
                        onClick={() => onToggleSetlist(doc.id)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          inSetlist
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-[#2C303B] bg-[#121419] text-[#A1A1AA] hover:text-white'
                        }`}
                        title={inSetlist ? 'Retirer de la setlist' : 'Ajouter à la setlist'}
                      >
                        {inSetlist ? 'Dans Setlist' : '+ Setlist'}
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
