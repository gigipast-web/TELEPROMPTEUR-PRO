import React, { useMemo, useState } from 'react';
import { Check, Copy, ExternalLink, Music, X } from 'lucide-react';
import { copyTextToClipboard, formatForMusicAI } from '../utils/sunoExport';

interface MusicAIExportModalProps {
  isOpen: boolean;
  title: string;
  author?: string;
  bpm?: number;
  content: string;
  styleHint?: string;
  onClose: () => void;
}

export const MusicAIExportModal: React.FC<MusicAIExportModalProps> = ({
  isOpen,
  title,
  author,
  bpm,
  content,
  styleHint,
  onClose,
}) => {
  const [copiedField, setCopiedField] = useState<'style' | 'lyrics' | 'all' | null>(null);
  const [customStyle, setCustomStyle] = useState('');

  const exportData = useMemo(
    () =>
      formatForMusicAI({
        title,
        author,
        bpm,
        content,
        styleHint: customStyle.trim() || styleHint,
      }),
    [title, author, bpm, content, styleHint, customStyle]
  );

  if (!isOpen) return null;

  const handleCopy = async (field: 'style' | 'lyrics' | 'all', value: string) => {
    const ok = await copyTextToClipboard(value);
    if (ok) {
      setCopiedField(field);
      window.setTimeout(() => {
        setCopiedField((prev) => (prev === field ? null : prev));
      }, 2200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Passerelle Suno / Udio"
    >
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#2C303B] bg-[#16181D] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232630] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Music className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Générer la musique (Suno / Udio)</h2>
              <p className="text-xs text-[#A1A1AA]">
                Utilisez vos crédits gratuits personnels puis réimportez le MP3 ici
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Quick 3-step guide */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-[#262932] bg-[#121419] p-3">
              <span className="font-mono font-semibold text-amber-400">1.</span>{' '}
              <span className="text-[#D4D4D8]">Copiez le style et les paroles nettoyées.</span>
            </div>
            <div className="rounded-lg border border-[#262932] bg-[#121419] p-3">
              <span className="font-mono font-semibold text-amber-400">2.</span>{' '}
              <span className="text-[#D4D4D8]">Collez-les gratuitement sur Suno ou Udio.</span>
            </div>
            <div className="rounded-lg border border-[#262932] bg-[#121419] p-3">
              <span className="font-mono font-semibold text-amber-400">3.</span>{' '}
              <span className="text-[#D4D4D8]">
                Téléchargez le MP3 et attachez-le dans la barre audio.
              </span>
            </div>
          </div>

          {/* Style prompt */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-white">Style musical & BPM</label>
              <button
                type="button"
                onClick={() => void handleCopy('style', exportData.stylePrompt)}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#343946] bg-[#1C1F26] px-2.5 py-1 text-xs font-medium text-[#E4E4E7] hover:bg-[#262A34] cursor-pointer"
              >
                {copiedField === 'style' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5 text-amber-400" />
                    <span>Copier le style</span>
                  </>
                )}
              </button>
            </div>
            <input
              type="text"
              value={customStyle}
              onChange={(e) => setCustomStyle(e.target.value)}
              placeholder={exportData.stylePrompt}
              className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2.5 text-xs text-white placeholder-[#D4D4D8] outline-none focus:border-amber-500"
            />
          </div>

          {/* Formatted lyrics */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label className="text-xs font-semibold text-white">
                Paroles formatées (sans accords, balises [Verse]/[Chorus])
              </label>
              <button
                type="button"
                onClick={() => void handleCopy('lyrics', exportData.lyrics)}
                className="inline-flex items-center gap-1.5 rounded-md border border-amber-500/50 bg-amber-500/15 px-2.5 py-1 text-xs font-medium text-amber-300 hover:bg-amber-500/25 cursor-pointer"
              >
                {copiedField === 'lyrics' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span className="text-emerald-300">Copié</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copier les paroles</span>
                  </>
                )}
              </button>
            </div>
            <textarea
              readOnly
              value={exportData.lyrics}
              rows={9}
              className="w-full resize-none rounded-xl border border-[#2C303B] bg-[#0E0F12] p-3.5 font-sans text-xs leading-6 text-[#E4E4E7] outline-none"
            />
          </div>

          {/* Open external free tools */}
          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <a
              href="https://suno.com/create"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0E0F12] hover:bg-amber-400 transition-colors"
            >
              <span>Ouvrir Suno</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <a
              href="https://www.udio.com/create"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-lg border border-[#343946] bg-[#1C1F26] px-4 py-2 text-xs font-semibold text-white hover:bg-[#262A34] transition-colors"
            >
              <span>Ouvrir Udio</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
            <button
              type="button"
              onClick={() => void handleCopy('all', exportData.combined)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2C303B] px-3 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
            >
              {copiedField === 'all' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  <span className="text-emerald-300">Tout copié</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Tout copier</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex justify-end border-t border-[#232630] bg-[#121419] px-6 py-3.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#262932] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[#343946] cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
