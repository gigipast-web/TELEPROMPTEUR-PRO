import React from 'react';
import { ListMusic, Play, Settings2, X } from 'lucide-react';
import { PromptDocument, ShowPlaylist } from '../types';
import { estimateDocSeconds, formatDurationTotal } from '../utils/scriptParser';

interface PlaylistDrawerProps {
  isOpen: boolean;
  playlists: ShowPlaylist[];
  activePlaylist: ShowPlaylist;
  documents: PromptDocument[];
  activeDocId: string;
  autoAdvanceEnabled: boolean;
  autoAdvanceDelay: number;
  onToggleAutoAdvance: (enabled: boolean) => void;
  onChangeAutoAdvanceDelay: (seconds: number) => void;
  onSelectPlaylist: (playlistId: string) => void;
  onSelectDoc: (docId: string) => void;
  onManagePlaylists: () => void;
  onClose: () => void;
}

const KIND_LABELS: Record<string, string> = {
  guitarpro: 'Guitar Pro',
  partition: 'Partition',
  chanson: 'Chanson',
  discours: 'Discours',
  animation: 'Animation',
};

export const PlaylistDrawer: React.FC<PlaylistDrawerProps> = ({
  isOpen,
  playlists,
  activePlaylist,
  documents,
  activeDocId,
  autoAdvanceEnabled,
  autoAdvanceDelay,
  onToggleAutoAdvance,
  onChangeAutoAdvanceDelay,
  onSelectPlaylist,
  onSelectDoc,
  onManagePlaylists,
  onClose,
}) => {
  if (!isOpen) return null;

  const docs = activePlaylist.docIds
    .map((id) => documents.find((d) => d.id === id))
    .filter((d): d is PromptDocument => Boolean(d));

  const totalSec = docs.reduce((sum, d) => sum + estimateDocSeconds(d), 0);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-sm flex-col border-l border-[#262932] bg-[#16181D] text-[#F4F4F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-[#262932] px-5 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-amber-400">
              <ListMusic className="h-3.5 w-3.5" />
              <span>Programme du spectacle</span>
            </div>
            <h2 className="mt-1 truncate text-base font-bold text-white">{activePlaylist.name}</h2>
            <p className="mt-0.5 text-xs text-[#A1A1AA] tabular-nums">
              {docs.length} morceau{docs.length > 1 ? 'x' : ''} · {formatDurationTotal(totalSec)}
              {activePlaylist.notes ? ` · ${activePlaylist.notes}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Playlist switcher when multiple shows exist */}
        {playlists.length > 1 && (
          <div className="border-b border-[#262932] px-5 py-3">
            <select
              value={activePlaylist.id}
              onChange={(e) => onSelectPlaylist(e.target.value)}
              className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-xs font-medium text-white outline-none focus:border-amber-500 cursor-pointer"
              aria-label="Changer de playlist"
            >
              {playlists.map((pl) => (
                <option key={pl.id} value={pl.id}>
                  {pl.name} ({pl.docIds.length})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Auto-advance chaining control */}
        <div className="border-b border-[#262932] bg-[#121419] px-5 py-3 space-y-2">
          <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
            <span>Enchaîner automatiquement</span>
            <input
              type="checkbox"
              checked={autoAdvanceEnabled}
              onChange={(e) => onToggleAutoAdvance(e.target.checked)}
              className="h-4 w-4 accent-amber-500 cursor-pointer"
            />
          </label>
          {autoAdvanceEnabled && (
            <div className="flex items-center justify-between gap-2 text-[11px] text-[#A1A1AA]">
              <span>Pause entre morceaux</span>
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
                    {sec}s
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Ordered queue */}
        <div className="flex-1 overflow-y-auto divide-y divide-[#232630]">
          {docs.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-white">Playlist vide</p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Ajoutez des chansons, partitions ou tablatures depuis l’onglet Bibliothèque.
              </p>
            </div>
          ) : (
            docs.map((doc, idx) => {
              const isActive = doc.id === activeDocId;
              const typeLabel =
                doc.kind === 'guitarpro'
                  ? KIND_LABELS.guitarpro
                  : doc.kind === 'partition'
                    ? KIND_LABELS.partition
                    : KIND_LABELS[doc.category] || 'Texte';
              return (
                <button
                  key={`${doc.id}-${idx}`}
                  type="button"
                  onClick={() => {
                    onSelectDoc(doc.id);
                    onClose();
                  }}
                  className={`flex w-full items-center gap-3.5 px-5 py-3.5 text-left transition-colors cursor-pointer ${
                    isActive ? 'bg-amber-500/12' : 'hover:bg-[#1C1F26]'
                  }`}
                >
                  <span
                    className={`w-6 text-center font-mono text-xs font-semibold tabular-nums ${
                      isActive ? 'text-amber-400' : 'text-[#71717A]'
                    }`}
                  >
                    {isActive ? (
                      <Play className="mx-auto h-3.5 w-3.5 fill-current text-amber-400" />
                    ) : (
                      String(idx + 1).padStart(2, '0')
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`truncate text-sm font-semibold ${
                        isActive ? 'text-amber-300' : 'text-white'
                      }`}
                    >
                      {doc.title}
                    </p>
                    <p className="truncate text-[11px] text-[#A1A1AA]">
                      {typeLabel}
                      {doc.author ? ` · ${doc.author}` : ''}
                    </p>
                  </div>
                </button>
              );
            })
          )}
        </div>

        <div className="border-t border-[#262932] p-4">
          <button
            type="button"
            onClick={() => {
              onClose();
              onManagePlaylists();
            }}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#343946] bg-[#1C1F26] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#262A34] transition-colors cursor-pointer"
          >
            <Settings2 className="h-3.5 w-3.5 text-amber-400" />
            <span>Gérer les playlists</span>
          </button>
        </div>
      </aside>
    </div>
  );
};
