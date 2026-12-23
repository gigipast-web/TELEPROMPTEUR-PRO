import React, { useRef, useState } from 'react';
import { ClipboardPaste, FileMusic, FileText, Upload, X } from 'lucide-react';
import { DocumentCategory, DocumentKind, PartitionPage } from '../types';
import { importDocumentFile } from '../utils/documentImporter';
import {
  importPartitionImages,
  importPartitionPdf,
  isImageFile,
  isPdfFile,
} from '../utils/partitionImporter';
import {
  formatFileSize,
  GUITAR_PRO_ACCEPT,
  GuitarProMetadata,
  inspectGuitarProFile,
  isGpbFile,
  isGuitarProFile,
} from '../utils/guitarProStore';
import { countWords } from '../utils/scriptParser';

export interface ImportPayload {
  title: string;
  author: string;
  category: DocumentCategory;
  kind: DocumentKind;
  content: string;
  partitionPages?: PartitionPage[];
  guitarProData?: Uint8Array;
  guitarProFileName?: string;
  trackCount?: number;
  bpm?: number;
}

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (payload: ImportPayload) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onImport }) => {
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [pdfMode, setPdfMode] = useState<'partition' | 'text'>('partition');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [kind, setKind] = useState<DocumentKind>('text');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('chanson');
  const [content, setContent] = useState('');
  const [partitionPages, setPartitionPages] = useState<PartitionPage[]>([]);
  const [guitarProData, setGuitarProData] = useState<Uint8Array | null>(null);
  const [guitarProFileName, setGuitarProFileName] = useState('');
  const [guitarProMeta, setGuitarProMeta] = useState<GuitarProMetadata | null>(null);
  const [importedFormat, setImportedFormat] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setKind('text');
    setTitle('');
    setAuthor('');
    setCategory('chanson');
    setContent('');
    setPartitionPages([]);
    setGuitarProData(null);
    setGuitarProFileName('');
    setGuitarProMeta(null);
    setImportedFormat(null);
    setProgressText(null);
    setError(null);
    setIsLoading(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFiles = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setError(null);
    setIsLoading(true);
    setProgressText(null);

    try {
      // Multiple images or single image -> visual sheet music partition
      if (files.every(isImageFile)) {
        setProgressText(
          files.length > 1
            ? `Préparation des ${files.length} pages…`
            : 'Chargement de l’image…'
        );
        const result = await importPartitionImages(files);
        setKind('partition');
        setCategory('partition');
        setTitle(result.title);
        setPartitionPages(result.pages);
        setGuitarProData(null);
        setGuitarProMeta(null);
        setContent('');
        setImportedFormat(`${result.pages.length} image${result.pages.length > 1 ? 's' : ''}`);
        return;
      }

      const first = files[0];

      // Helpful notice for .gpb extension
      if (isGpbFile(first)) {
        setError(
          'L’extension .gpb n’est pas un format Guitar Pro standard. Exportez votre tablature depuis Guitar Pro ou MuseScore au format .gp, .gpx, .gp5 ou .musicxml puis importez-la ici.'
        );
        return;
      }

      // Guitar Pro / MusicXML interactive tablature
      if (isGuitarProFile(first)) {
        setProgressText('Analyse de la tablature Guitar Pro…');
        const { bytes, metadata } = await inspectGuitarProFile(first);
        setKind('guitarpro');
        setCategory('partition');
        setTitle(metadata.title);
        setAuthor(metadata.artist);
        setGuitarProData(bytes);
        setGuitarProFileName(first.name);
        setGuitarProMeta(metadata);
        setPartitionPages([]);
        setContent('');
        setImportedFormat(
          `${metadata.formatLabel} · ${metadata.trackCount} piste${metadata.trackCount > 1 ? 's' : ''}`
        );
        return;
      }

      if (isPdfFile(first) && pdfMode === 'partition') {
        const result = await importPartitionPdf(first, (cur, total) => {
          setProgressText(`Conversion de la partition : page ${cur} / ${total}…`);
        });
        setKind('partition');
        setCategory('partition');
        setTitle(result.title);
        setPartitionPages(result.pages);
        setGuitarProData(null);
        setGuitarProMeta(null);
        setContent('');
        setImportedFormat(`PDF · ${result.pages.length} page${result.pages.length > 1 ? 's' : ''}`);
        return;
      }

      const result = await importDocumentFile(first);
      if (!result.content) {
        setError(
          isPdfFile(first)
            ? 'Ce PDF ne contient pas de texte sélectionnable. Sélectionnez « PDF → Partition » pour l’importer tel quel.'
            : 'Aucun texte lisible n’a été détecté dans ce fichier.'
        );
      } else {
        setKind('text');
        setPartitionPages([]);
        setGuitarProData(null);
        setGuitarProMeta(null);
        setTitle(result.title);
        setContent(result.content);
        setImportedFormat(result.format.toUpperCase());
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Impossible de lire ce fichier. Vérifiez le format (.gp, .gpx, .gp3–.gp5, .musicxml, PDF, DOCX, TXT).'
      );
    } finally {
      setIsLoading(false);
      setProgressText(null);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (kind === 'guitarpro') {
      if (!guitarProData) {
        setError('Ajoutez un fichier Guitar Pro (.gp, .gpx, .gp3–.gp5) ou MusicXML.');
        return;
      }
      onImport({
        title: title.trim() || guitarProMeta?.title || 'Tablature Guitar Pro',
        author: author.trim() || 'Guitar Pro',
        category: 'partition',
        kind: 'guitarpro',
        content: '',
        guitarProData,
        guitarProFileName,
        trackCount: guitarProMeta?.trackCount || 1,
        bpm: guitarProMeta?.tempo || 120,
      });
      handleClose();
      return;
    }

    if (kind === 'partition') {
      if (partitionPages.length === 0) {
        setError('Ajoutez une partition PDF ou une ou plusieurs images.');
        return;
      }
      onImport({
        title: title.trim() || 'Nouvelle partition',
        author: author.trim() || 'Partition',
        category: 'partition',
        kind: 'partition',
        content: '',
        partitionPages,
      });
      handleClose();
      return;
    }

    if (!content.trim()) {
      setError('Ajoutez ou importez un texte avant d’enregistrer.');
      return;
    }
    onImport({
      title: title.trim() || 'Nouveau texte',
      author: author.trim() || 'Importé',
      category,
      kind: 'text',
      content: content.trim(),
    });
    handleClose();
  };

  const words = countWords(content);
  const isScoreKind = kind === 'partition' || kind === 'guitarpro';
  const hasLoadedItem =
    kind === 'guitarpro'
      ? Boolean(guitarProData)
      : kind === 'partition'
        ? partitionPages.length > 0
        : Boolean(content);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#262932] bg-[#16181D] text-[#F4F4F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#262932] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">
              Importer un document, une partition ou une tablature
            </h2>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              Guitar Pro (.gp, .gpx, .gp3–.gp5, .musicxml), PDF, images, Word (.docx), ChordPro ou TXT.
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="rounded-lg p-1.5 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
            aria-label="Fermer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode switch */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-1">
            <button
              type="button"
              onClick={() => {
                setTab('file');
                setError(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'file' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Depuis un fichier</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('paste');
                setKind('text');
                setPartitionPages([]);
                setGuitarProData(null);
                setGuitarProMeta(null);
                setError(null);
              }}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'paste' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Copier-coller</span>
            </button>
          </div>

          {tab === 'file' && !hasLoadedItem && (
            <div className="inline-flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-1 text-xs">
              <button
                type="button"
                onClick={() => setPdfMode('partition')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  pdfMode === 'partition'
                    ? 'bg-amber-500/20 text-amber-300'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                PDF → Partition
              </button>
              <button
                type="button"
                onClick={() => setPdfMode('text')}
                className={`rounded-md px-2.5 py-1 font-medium transition-colors cursor-pointer ${
                  pdfMode === 'text'
                    ? 'bg-[#262932] text-white'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                PDF → Texte
              </button>
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {tab === 'file' && !hasLoadedItem && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files.length > 0) {
                  void handleFiles(e.dataTransfer.files);
                }
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-[#3A3F4D] bg-[#0E0F12]/70 hover:border-amber-500/60 hover:bg-[#121419]'
              }`}
            >
              {pdfMode === 'partition' ? (
                <FileMusic className="h-9 w-9 text-amber-400" />
              ) : (
                <FileText className="h-9 w-9 text-amber-400" />
              )}
              <p className="mt-3 text-sm font-medium text-white">
                {isLoading
                  ? progressText || 'Import en cours…'
                  : 'Déposez vos fichiers ici ou cliquez pour parcourir'}
              </p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Guitar Pro (.gp, .gpx, .gp3–.gp5, .gtp, .musicxml) · PDF / Images · Word / TXT / ChordPro
              </p>
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={`${GUITAR_PRO_ACCEPT},.txt,.md,.cho,.chopro,.pro,.crd,.docx,.pdf,.png,.jpg,.jpeg,.webp,image/*,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document`}
                className="hidden"
                onChange={(e) => {
                  if (e.target.files && e.target.files.length > 0) {
                    void handleFiles(e.target.files);
                  }
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {(tab === 'paste' || hasLoadedItem) && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-medium text-[#D4D4D8]">Titre</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder={
                      isScoreKind
                        ? 'Ex. : Clair de Lune, Morceau guitare…'
                        : 'Ex. : Discours de bienvenue ou titre de chanson'
                    }
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#D4D4D8]">Catégorie</span>
                  <select
                    value={isScoreKind ? 'partition' : category}
                    disabled={isScoreKind}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500 disabled:opacity-75"
                  >
                    {isScoreKind ? (
                      <option value="partition">
                        {kind === 'guitarpro' ? 'Tablature Guitar Pro' : 'Partition'}
                      </option>
                    ) : (
                      <>
                        <option value="chanson">Chanson</option>
                        <option value="discours">Discours</option>
                        <option value="animation">Animation</option>
                      </>
                    )}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D4D4D8]">
                  Compositeur / Artiste (optionnel)
                </span>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Ex. : Compositeur, tonalité, instrument…"
                  className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                />
              </label>

              {kind === 'guitarpro' && guitarProMeta && guitarProData ? (
                <div className="space-y-3 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 font-medium text-amber-300">
                      <FileMusic className="h-4 w-4" />
                      <span>{importedFormat}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setGuitarProData(null);
                        setGuitarProMeta(null);
                        setGuitarProFileName('');
                        setKind('text');
                        setImportedFormat(null);
                      }}
                      className="text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Changer de fichier
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#A1A1AA]">
                    <span className="text-[#E4E4E7]">{guitarProFileName}</span>
                    <span className="font-mono tabular-nums">
                      {formatFileSize(guitarProData.length)}
                    </span>
                    <span className="font-mono tabular-nums">{guitarProMeta.tempo} BPM</span>
                  </div>

                  <div className="border-t border-[#232630] pt-2.5">
                    <p className="mb-1.5 text-[11px] font-medium uppercase tracking-wide text-[#71717A]">
                      Pistes détectées ({guitarProMeta.trackNames.length})
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {guitarProMeta.trackNames.map((name, i) => (
                        <span
                          key={`${i}-${name}`}
                          className="rounded border border-[#2C303B] bg-[#16181D] px-2.5 py-1 text-xs text-[#E4E4E7]"
                        >
                          {i + 1}. {name}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ) : kind === 'partition' ? (
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#D4D4D8]">
                      Aperçu ({importedFormat || `${partitionPages.length} pages`})
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setPartitionPages([]);
                        setKind('text');
                        setImportedFormat(null);
                      }}
                      className="text-amber-400 hover:text-amber-300 cursor-pointer"
                    >
                      Changer de fichier
                    </button>
                  </div>
                  <div className="grid max-h-[260px] grid-cols-2 gap-3 overflow-y-auto rounded-lg border border-[#2C303B] bg-[#0E0F12] p-3 sm:grid-cols-4">
                    {partitionPages.map((p) => (
                      <div key={p.index} className="space-y-1">
                        <div className="overflow-hidden rounded border border-[#2C303B] bg-white">
                          <img
                            src={p.dataUrl}
                            alt={`Page ${p.index + 1}`}
                            className="aspect-[3/4] w-full object-contain"
                          />
                        </div>
                        <p className="text-center font-mono text-[11px] text-[#A1A1AA]">
                          Page {p.index + 1}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <label className="block space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-[#D4D4D8]">
                      Texte ou paroles {importedFormat ? `(${importedFormat} extrait)` : ''}
                    </span>
                    <span className="text-[#A1A1AA] tabular-nums">{words} mots</span>
                  </div>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={8}
                    placeholder="Collez votre texte ici… Astuce : utilisez [Refrain] ou [Couplet 1] pour marquer les sections."
                    className="w-full resize-none rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2.5 text-sm leading-relaxed text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                  />
                </label>
              )}
            </>
          )}

          {error && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs text-red-300">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between border-t border-[#262932] pt-4">
            <button
              type="button"
              onClick={handleClose}
              className="rounded-lg px-4 py-2 text-sm font-medium text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={isLoading || !hasLoadedItem}
              className="rounded-lg bg-amber-500 px-5 py-2 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 disabled:opacity-40 disabled:pointer-events-none transition-colors cursor-pointer"
            >
              Enregistrer et ouvrir
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
