import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ExternalLink,
  FileText,
  Loader2,
  Music,
  RefreshCw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react';
import { DocumentCategory, PromptDocument } from '../types';
import { countWords, estimateReadingTime } from '../utils/scriptParser';
import { stripChords } from '../utils/chordPro';
import { MusicAIExportModal } from './MusicAIExportModal';

export type CreationMode = 'text-from-idea' | 'song-from-idea' | 'song-from-text';

export interface GeneratedDocumentPayload {
  title: string;
  author: string;
  category: DocumentCategory;
  bpm?: number;
  content: string;
}

interface CreationStudioModalProps {
  isOpen: boolean;
  initialMode?: CreationMode;
  initialSourceDocId?: string;
  documents: PromptDocument[];
  activePlaylistName: string;
  onClose: () => void;
  onSave: (
    payload: GeneratedDocumentPayload,
    options: { addToPlaylist: boolean; targetView: 'remote' | 'editor' }
  ) => void;
}

const SONG_STYLES = [
  'Variété française',
  'Pop acoustique',
  'Ballade piano / voix',
  'Rock français',
  'Folk / Guitare',
  'Rap / Slam',
  'Jazz / Blues',
  'Reggae / Doux',
  'Électro / Énergique',
];

const MOOD_SUGGESTIONS_TEXT = [
  'Chaleureux et inspirant',
  'Drôle et complice',
  'Solennel et émouvant',
  'Dynamique et festif',
  'Poétique et doux',
];

const MOOD_SUGGESTIONS_SONG = [
  'Émouvante et sincère',
  'Lumineuse et entraînante',
  'Nostalgique et poétique',
  'Festive et fédératrice',
  'Douce et intime',
];

const MUSICAL_KEYS = ['', 'C', 'G', 'D', 'A', 'E', 'F', 'Am', 'Em', 'Dm', 'Bm'];

export const CreationStudioModal: React.FC<CreationStudioModalProps> = ({
  isOpen,
  initialMode = 'song-from-idea',
  initialSourceDocId,
  documents,
  activePlaylistName,
  onClose,
  onSave,
}) => {
  const [mode, setMode] = useState<CreationMode>(initialMode);
  const [prompt, setPrompt] = useState('');
  const [sourceDocId, setSourceDocId] = useState('');
  const [sourceText, setSourceText] = useState('');
  const [targetCategory, setTargetCategory] = useState<'discours' | 'animation'>('discours');
  const [style, setStyle] = useState('Variété française');
  const [mood, setMood] = useState('Émouvante et sincère');
  const [length, setLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [includeChords, setIncludeChords] = useState(true);
  const [musicalKey, setMusicalKey] = useState('');

  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<GeneratedDocumentPayload | null>(null);
  const [addToPlaylist, setAddToPlaylist] = useState(true);
  const [showMusicAI, setShowMusicAI] = useState(false);

  const textDocuments = useMemo(
    () => documents.filter((d) => !d.kind || d.kind === 'text'),
    [documents]
  );

  // Sync initial props each time modal opens
  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setError(null);
    setResult(null);
    setIsGenerating(false);

    if (initialMode === 'text-from-idea') {
      setMood('Chaleureux et inspirant');
    } else {
      setMood('Émouvante et sincère');
    }

    if (initialSourceDocId) {
      const found = textDocuments.find((d) => d.id === initialSourceDocId);
      if (found) {
        setSourceDocId(found.id);
        setSourceText(stripChords(found.content));
        return;
      }
    }
    setSourceDocId('');
  }, [isOpen, initialMode, initialSourceDocId, textDocuments]);

  if (!isOpen) return null;

  const handleModeSwitch = (nextMode: CreationMode) => {
    setMode(nextMode);
    setError(null);
    if (nextMode === 'text-from-idea' && MOOD_SUGGESTIONS_SONG.includes(mood)) {
      setMood(MOOD_SUGGESTIONS_TEXT[0]);
    } else if (nextMode !== 'text-from-idea' && MOOD_SUGGESTIONS_TEXT.includes(mood)) {
      setMood(MOOD_SUGGESTIONS_SONG[0]);
    }
  };

  const handlePickSourceDoc = (id: string) => {
    setSourceDocId(id);
    if (!id) return;
    const found = textDocuments.find((d) => d.id === id);
    if (found) {
      setSourceText(stripChords(found.content));
    }
  };

  const handleGenerate = async () => {
    setError(null);

    if (mode === 'song-from-text' && !sourceText.trim()) {
      setError('Sélectionnez un texte de votre bibliothèque ou collez un texte à transformer.');
      return;
    }
    if ((mode === 'text-from-idea' || mode === 'song-from-idea') && !prompt.trim()) {
      setError('Décrivez brièvement votre idée ou votre thème avant de lancer la création.');
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch('/api/ai/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode,
          prompt: prompt.trim(),
          sourceText: mode === 'song-from-text' ? sourceText.trim() : undefined,
          style: mode === 'text-from-idea' ? '' : style,
          mood,
          length,
          includeChords: mode === 'text-from-idea' ? false : includeChords,
          musicalKey: mode !== 'text-from-idea' && includeChords ? musicalKey : '',
          targetCategory,
        }),
      });

      const data = (await response.json().catch(() => ({}))) as Partial<GeneratedDocumentPayload> & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error || 'La génération a échoué. Veuillez réessayer.');
      }

      if (!data.content || typeof data.content !== 'string') {
        throw new Error('Aucun texte exploitable n’a été retourné.');
      }

      setResult({
        title: (data.title || 'Nouvelle création').trim(),
        author: (data.author || '').trim(),
        category:
          data.category === 'chanson' ||
          data.category === 'discours' ||
          data.category === 'animation'
            ? data.category
            : mode === 'text-from-idea'
              ? targetCategory
              : 'chanson',
        bpm: typeof data.bpm === 'number' && data.bpm >= 40 ? data.bpm : undefined,
        content: data.content,
      });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Erreur lors de la génération. Veuillez réessayer.'
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const resultWords = result ? countWords(stripChords(result.content)) : 0;
  const resultDuration = result ? estimateReadingTime(stripChords(result.content)) : '';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Studio de création"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#2C303B] bg-[#16181D] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#232630] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
              <Sparkles className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Studio de création</h2>
              <p className="text-xs text-[#A1A1AA]">
                Rédigez un texte, composez une chanson ou transformez un texte existant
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
          {!result ? (
            <>
              {/* Mode selector */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 rounded-xl border border-[#262932] bg-[#0E0F12] p-1">
                <button
                  type="button"
                  onClick={() => handleModeSwitch('text-from-idea')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'text-from-idea'
                      ? 'bg-[#262932] text-white'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5 text-amber-400" />
                  <span>Texte depuis une idée</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('song-from-idea')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'song-from-idea'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <Music className="h-3.5 w-3.5 text-amber-400" />
                  <span>Chanson depuis une idée</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleModeSwitch('song-from-text')}
                  className={`flex items-center justify-center gap-2 rounded-lg px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer ${
                    mode === 'song-from-text'
                      ? 'bg-amber-500/20 text-amber-300'
                      : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  <Wand2 className="h-3.5 w-3.5 text-amber-400" />
                  <span>Texte → Chanson</span>
                </button>
              </div>

              {/* Mode-specific input fields */}
              {mode === 'song-from-text' ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-xs font-medium text-[#D4D4D8]">
                      Texte source à transformer
                    </label>
                    {textDocuments.length > 0 && (
                      <select
                        value={sourceDocId}
                        onChange={(e) => handlePickSourceDoc(e.target.value)}
                        className="max-w-[260px] rounded-lg border border-[#2C303B] bg-[#0E0F12] px-2.5 py-1.5 text-xs text-white outline-none focus:border-amber-500 cursor-pointer"
                        aria-label="Charger un document de la bibliothèque"
                      >
                        <option value="">Importer depuis la bibliothèque…</option>
                        {textDocuments.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.title}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                  <textarea
                    value={sourceText}
                    onChange={(e) => {
                      setSourceText(e.target.value);
                      if (sourceDocId) setSourceDocId('');
                    }}
                    rows={6}
                    placeholder="Collez ici un poème, un discours, une lettre ou une histoire à adapter en chanson…"
                    className="w-full resize-y rounded-xl border border-[#2C303B] bg-[#0E0F12] p-3.5 text-sm leading-relaxed text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                  />
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-[#A1A1AA]">
                      Consignes complémentaires (optionnel)
                    </span>
                    <input
                      type="text"
                      value={prompt}
                      onChange={(e) => setPrompt(e.target.value)}
                      placeholder="Ex. : Insister sur le refrain fédérateur, garder l’humour de la fin…"
                      className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                    />
                  </label>
                </div>
              ) : (
                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#D4D4D8]">
                    {mode === 'text-from-idea'
                      ? 'Décrivez votre idée, le sujet ou l’événement'
                      : 'Décrivez le thème, l’histoire ou le message de la chanson'}
                  </span>
                  <textarea
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                    rows={4}
                    placeholder={
                      mode === 'text-from-idea'
                        ? 'Ex. : Discours de bienvenue chaleureux pour les 40 ans de Claire, évoquer les voyages et conclure par un toast…'
                        : 'Ex. : Une chanson sur un été tardif au bord de l’océan, la liberté de tout recommencer, un refrain facile à reprendre en chœur…'
                    }
                    className="w-full resize-y rounded-xl border border-[#2C303B] bg-[#0E0F12] p-3.5 text-sm leading-relaxed text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                  />
                </label>
              )}

              {/* Creative options grid */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                {mode === 'text-from-idea' ? (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#A1A1AA]">Type de texte</span>
                    <select
                      value={targetCategory}
                      onChange={(e) =>
                        setTargetCategory(e.target.value as 'discours' | 'animation')
                      }
                      className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="discours">Discours / Présentation</option>
                      <option value="animation">Animation / Scène</option>
                    </select>
                  </label>
                ) : (
                  <label className="block space-y-1.5">
                    <span className="text-xs font-medium text-[#A1A1AA]">Style musical</span>
                    <select
                      value={style}
                      onChange={(e) => setStyle(e.target.value)}
                      className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500 cursor-pointer"
                    >
                      {SONG_STYLES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                <label className="block space-y-1.5">
                  <span className="text-xs font-medium text-[#A1A1AA]">Longueur</span>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-1">
                    {(
                      [
                        { id: 'short', label: 'Court' },
                        { id: 'medium', label: 'Moyen' },
                        { id: 'long', label: 'Long' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setLength(opt.id)}
                        className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          length === opt.id
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </label>
              </div>

              {/* Mood / Tone */}
              <div className="space-y-2">
                <label className="block text-xs font-medium text-[#A1A1AA]">
                  Ton / Émotion
                </label>
                <input
                  type="text"
                  value={mood}
                  onChange={(e) => setMood(e.target.value)}
                  placeholder="Ex. : Joyeux, tendre, engagé, mystérieux…"
                  className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {(mode === 'text-from-idea' ? MOOD_SUGGESTIONS_TEXT : MOOD_SUGGESTIONS_SONG).map(
                    (preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setMood(preset)}
                        className={`rounded-md border px-2.5 py-1 text-xs transition-colors cursor-pointer ${
                          mood === preset
                            ? 'border-amber-500/50 bg-amber-500/15 text-amber-300'
                            : 'border-[#262932] bg-[#121419] text-[#A1A1AA] hover:text-white'
                        }`}
                      >
                        {preset}
                      </button>
                    )
                  )}
                </div>
              </div>

              {/* ChordPro options for songs */}
              {mode !== 'text-from-idea' && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262932] bg-[#121419] px-4 py-3">
                  <label className="inline-flex items-center gap-2.5 text-sm text-[#E4E4E7] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeChords}
                      onChange={(e) => setIncludeChords(e.target.checked)}
                      className="h-4 w-4 accent-amber-500 cursor-pointer"
                    />
                    <span>Inclure les accords guitare / piano (format ChordPro)</span>
                  </label>

                  {includeChords && (
                    <label className="inline-flex items-center gap-2 text-xs text-[#A1A1AA]">
                      <span>Tonalité :</span>
                      <select
                        value={musicalKey}
                        onChange={(e) => setMusicalKey(e.target.value)}
                        className="rounded-md border border-[#2C303B] bg-[#0E0F12] px-2.5 py-1 text-xs text-white outline-none focus:border-amber-500 cursor-pointer"
                      >
                        {MUSICAL_KEYS.map((k) => (
                          <option key={k || 'auto'} value={k}>
                            {k || 'Auto'}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </div>
              )}
            </>
          ) : (
            /* Result Preview & Edit Step */
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A1A1AA]">
                <button
                  type="button"
                  onClick={() => setResult(null)}
                  className="inline-flex items-center gap-1.5 font-medium text-[#D4D4D8] hover:text-white cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Modifier la demande</span>
                </button>
                <div className="flex items-center gap-2 tabular-nums">
                  <span>{resultWords} mots</span>
                  <span aria-hidden="true">·</span>
                  <span>Durée estimée : {resultDuration}</span>
                  {result.bpm ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-amber-300">{result.bpm} BPM</span>
                    </>
                  ) : null}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-medium text-[#A1A1AA]">Titre</span>
                  <input
                    type="text"
                    value={result.title}
                    onChange={(e) => setResult({ ...result, title: e.target.value })}
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2 text-sm font-semibold text-white outline-none focus:border-amber-500"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#A1A1AA]">
                    {result.category === 'chanson' ? 'Tempo (BPM)' : 'Catégorie'}
                  </span>
                  {result.category === 'chanson' ? (
                    <input
                      type="number"
                      min={40}
                      max={220}
                      value={result.bpm ?? 96}
                      onChange={(e) =>
                        setResult({
                          ...result,
                          bpm: Math.max(40, Math.min(220, Number(e.target.value) || 96)),
                        })
                      }
                      className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2 text-sm text-white outline-none focus:border-amber-500"
                    />
                  ) : (
                    <select
                      value={result.category}
                      onChange={(e) =>
                        setResult({ ...result, category: e.target.value as DocumentCategory })
                      }
                      className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500 cursor-pointer"
                    >
                      <option value="discours">Discours</option>
                      <option value="animation">Animation</option>
                    </select>
                  )}
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#A1A1AA]">Contenu généré (modifiable)</span>
                <textarea
                  value={result.content}
                  onChange={(e) => setResult({ ...result, content: e.target.value })}
                  rows={12}
                  className="w-full resize-y rounded-xl border border-[#2C303B] bg-[#0E0F12] p-4 font-sans text-sm leading-7 text-[#F4F4F5] outline-none focus:border-amber-500"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-[#D4D4D8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={addToPlaylist}
                  onChange={(e) => setAddToPlaylist(e.target.checked)}
                  className="h-3.5 w-3.5 accent-amber-500 cursor-pointer"
                />
                <span>
                  Ajouter aussi à la playlist active («{' '}
                  <span className="font-medium text-white">{activePlaylistName}</span> »)
                </span>
              </label>
            </div>
          )}

          {/* Error banner */}
          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-red-500/40 bg-red-500/10 px-4 py-3 text-xs text-red-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
              <span>{error}</span>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#232630] bg-[#121419] px-6 py-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3.5 py-2 text-xs font-medium text-[#A1A1AA] hover:text-white cursor-pointer"
          >
            Annuler
          </button>

          {!result ? (
            <button
              type="button"
              disabled={isGenerating}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-5 py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 disabled:opacity-60 transition-colors cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Création en cours…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>
                    {mode === 'text-from-idea'
                      ? 'Créer le texte'
                      : mode === 'song-from-text'
                        ? 'Transformer en chanson'
                        : 'Créer la chanson'}
                  </span>
                </>
              )}
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              {result.category === 'chanson' && (
                <button
                  type="button"
                  onClick={() => setShowMusicAI(true)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20 cursor-pointer"
                  title="Copier les paroles pour Suno ou Udio (gratuit)"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span>Suno / Udio</span>
                </button>
              )}
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void handleGenerate()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3.5 py-2 text-xs font-medium text-[#E4E4E7] hover:bg-[#262A34] disabled:opacity-50 cursor-pointer"
              >
                {isGenerating ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="h-3.5 w-3.5" />
                )}
                <span>Régénérer</span>
              </button>
              <button
                type="button"
                onClick={() => onSave(result, { addToPlaylist, targetView: 'editor' })}
                className="rounded-lg border border-[#343946] bg-[#1C1F26] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#262A34] cursor-pointer"
              >
                Ouvrir dans l’éditeur
              </button>
              <button
                type="button"
                onClick={() => onSave(result, { addToPlaylist, targetView: 'remote' })}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-semibold text-[#0E0F12] hover:bg-amber-400 cursor-pointer"
              >
                <span>Enregistrer et projeter</span>
              </button>
            </div>
          )}
        </div>
      </div>

      {result && (
        <MusicAIExportModal
          isOpen={showMusicAI}
          title={result.title}
          author={result.author}
          bpm={result.bpm}
          content={result.content}
          styleHint={style}
          onClose={() => setShowMusicAI(false)}
        />
      )}
    </div>
  );
};
