import React, { useMemo, useState } from 'react';
import { Copy, Plus, Search, Trash2, Upload } from 'lucide-react';
import { DocumentCategory, PromptDocument } from '../types';
import { countWords, estimateReadingTime } from '../utils/scriptParser';

interface LibraryPanelProps {
  documents: PromptDocument[];
  activeDocId: string;
  onSelect: (docId: string) => void;
  onCreateNew: () => void;
  onOpenImport: () => void;
  onDuplicate: (docId: string) => void;
  onDelete: (docId: string) => void;
}

const CATEGORY_LABELS: Record<'all' | DocumentCategory, string> = {
  all: 'Tout',
  chanson: 'Chansons',
  discours: 'Discours',
  animation: 'Animations',
};

export const LibraryPanel: React.FC<LibraryPanelProps> = ({
  documents,
  activeDocId,
  onSelect,
  onCreateNew,
  onOpenImport,
  onDuplicate,
  onDelete,
}) => {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | DocumentCategory>('all');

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
      {/* Header & actions */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Bibliothèque</h1>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            {documents.length} {documents.length > 1 ? 'textes enregistrés' : 'texte enregistré'} sur cet ordinateur
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-2 rounded-lg border border-[#343946] bg-[#1C1F26] px-4 py-2.5 text-sm font-medium text-[#F4F4F5] hover:bg-[#262A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-4 w-4 text-amber-400" />
            <span>Importer (.docx, .pdf, .txt)</span>
          </button>
          <button
            type="button"
            onClick={onCreateNew}
            className="inline-flex items-center gap-2 rounded-lg bg-[#F4F4F5] px-4 py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>Nouveau texte</span>
          </button>
        </div>
      </div>

      {/* Filter & search bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 rounded-lg border border-[#262932] bg-[#16181D] p-1">
          {(['all', 'chanson', 'discours', 'animation'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setFilter(cat)}
              className={`rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === cat
                  ? 'bg-[#262932] text-white'
                  : 'text-[#A1A1AA] hover:text-white'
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
            placeholder="Rechercher un titre ou des paroles…"
            className="w-full rounded-lg border border-[#262932] bg-[#16181D] py-2 pl-9 pr-3 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500/70"
          />
        </div>
      </div>

      {/* Document grid / list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#2C303B] bg-[#16181D]/60 px-6 py-16 text-center">
          <p className="text-base font-medium text-white">Aucun document trouvé</p>
          <p className="mt-1 text-sm text-[#A1A1AA]">
            Modifiez votre recherche, importez un fichier Word / PDF ou créez un nouveau texte.
          </p>
          <button
            type="button"
            onClick={onOpenImport}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 transition-colors cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            <span>Importer un document</span>
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#232630] overflow-hidden rounded-xl border border-[#262932] bg-[#16181D]">
          {filtered.map((doc) => {
            const isActive = doc.id === activeDocId;
            const words = countWords(doc.content);
            const duration = estimateReadingTime(doc.content);
            const preview = doc.content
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
                  <div className="flex items-center gap-2.5 text-xs text-[#A1A1AA]">
                    <span className={isActive ? 'font-medium text-amber-400' : ''}>
                      {CATEGORY_LABELS[doc.category]}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{words} mots</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{duration}</span>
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
    </div>
  );
};
