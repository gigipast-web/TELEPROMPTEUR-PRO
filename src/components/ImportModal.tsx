import React, { useRef, useState } from 'react';
import { ClipboardPaste, FileText, Upload, X } from 'lucide-react';
import { DocumentCategory } from '../types';
import { importDocumentFile } from '../utils/documentImporter';
import { countWords } from '../utils/scriptParser';

interface ImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImport: (payload: {
    title: string;
    author: string;
    category: DocumentCategory;
    content: string;
  }) => void;
}

export const ImportModal: React.FC<ImportModalProps> = ({ isOpen, onClose, onImport }) => {
  const [tab, setTab] = useState<'file' | 'paste'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [category, setCategory] = useState<DocumentCategory>('chanson');
  const [content, setContent] = useState('');
  const [importedFormat, setImportedFormat] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!isOpen) return null;

  const resetForm = () => {
    setTitle('');
    setAuthor('');
    setCategory('chanson');
    setContent('');
    setImportedFormat(null);
    setError(null);
    setIsLoading(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const handleFile = async (file: File) => {
    setError(null);
    setIsLoading(true);
    try {
      const result = await importDocumentFile(file);
      if (!result.content) {
        setError('Aucun texte lisible n’a été détecté dans ce fichier.');
      } else {
        setTitle(result.title);
        setContent(result.content);
        setImportedFormat(result.format.toUpperCase());
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Impossible de lire ce fichier.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) {
      setError('Ajoutez ou importez un texte avant d’enregistrer.');
      return;
    }
    onImport({
      title: title.trim() || 'Nouveau texte',
      author: author.trim() || 'Importé',
      category,
      content: content.trim(),
    });
    handleClose();
  };

  const words = countWords(content);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onClick={handleClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-[#262932] bg-[#16181D] text-[#F4F4F5] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#262932] px-6 py-4">
          <div>
            <h2 className="text-lg font-semibold text-white">Importer un texte</h2>
            <p className="mt-0.5 text-xs text-[#A1A1AA]">
              Fichiers Word (.docx), PDF (.pdf), texte (.txt) ou copier-coller direct.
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
        <div className="px-6 pt-5">
          <div className="inline-flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-1">
            <button
              type="button"
              onClick={() => setTab('file')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'file' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Depuis un fichier</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('paste')}
              className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                tab === 'paste' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              <ClipboardPaste className="h-3.5 w-3.5" />
              <span>Copier-coller</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          {tab === 'file' && !content && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                const dropped = e.dataTransfer.files[0];
                if (dropped) void handleFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex flex-col items-center justify-center rounded-xl border border-dashed px-6 py-12 text-center transition-colors cursor-pointer ${
                isDragging
                  ? 'border-amber-500 bg-amber-500/10'
                  : 'border-[#3A3F4D] bg-[#0E0F12]/70 hover:border-amber-500/60 hover:bg-[#121419]'
              }`}
            >
              <FileText className="h-9 w-9 text-amber-400" />
              <p className="mt-3 text-sm font-medium text-white">
                {isLoading
                  ? 'Extraction du texte en cours…'
                  : 'Déposez un fichier ici ou cliquez pour parcourir'}
              </p>
              <p className="mt-1 text-xs text-[#A1A1AA]">
                Formats acceptés : Word (.docx), PDF (.pdf), Texte (.txt)
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".txt,.md,.docx,.pdf,text/plain,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                className="hidden"
                onChange={(e) => {
                  const selected = e.target.files?.[0];
                  if (selected) void handleFile(selected);
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {(tab === 'paste' || content) && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <label className="sm:col-span-2 block space-y-1">
                  <span className="text-xs font-medium text-[#D4D4D8]">Titre</span>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Ex. : Discours de bienvenue ou titre de chanson"
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#D4D4D8]">Catégorie</span>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as DocumentCategory)}
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                  >
                    <option value="chanson">Chanson</option>
                    <option value="discours">Discours</option>
                    <option value="animation">Animation</option>
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-[#D4D4D8]">
                  Auteur / Artiste (optionnel)
                </span>
                <input
                  type="text"
                  value={author}
                  onChange={(e) => setAuthor(e.target.value)}
                  placeholder="Ex. : Soirée d’anniversaire, Artiste…"
                  className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white placeholder-[#71717A] outline-none focus:border-amber-500"
                />
              </label>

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
              disabled={isLoading || !content.trim()}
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
