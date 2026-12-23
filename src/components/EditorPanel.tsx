import React from 'react';
import { Upload, Wand2 } from 'lucide-react';
import { DocumentCategory, PromptDocument } from '../types';
import { countWords, estimateReadingTime } from '../utils/scriptParser';

interface EditorPanelProps {
  document: PromptDocument;
  onUpdate: (patch: Partial<PromptDocument>) => void;
  onOpenImport: () => void;
  onTransformToSong: () => void;
  onGoToRemote: () => void;
}

export const EditorPanel: React.FC<EditorPanelProps> = ({
  document,
  onUpdate,
  onOpenImport,
  onTransformToSong,
  onGoToRemote,
}) => {
  const words = countWords(document.content);
  const duration = estimateReadingTime(document.content);

  const insertSectionTag = (tag: string) => {
    const addition = `${document.content.endsWith('\n') || !document.content ? '' : '\n\n'}[${tag}]\n`;
    onUpdate({
      content: `${document.content}${addition}`,
      updatedAt: Date.now(),
    });
  };

  return (
    <div className="flex h-full flex-col gap-4 rounded-xl border border-[#262932] bg-[#16181D] p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
          <span className="tabular-nums">{words} mots</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">Durée estimée : {duration}</span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onTransformToSong}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Wand2 className="h-3.5 w-3.5" />
            <span>Mettre en chanson</span>
          </button>
          <button
            type="button"
            onClick={onOpenImport}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-1.5 text-xs font-medium text-[#F4F4F5] hover:bg-[#262A34] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-amber-400" />
            <span>Importer</span>
          </button>
          <button
            type="button"
            onClick={onGoToRemote}
            className="inline-flex items-center rounded-lg bg-[#F4F4F5] px-3 py-1.5 text-xs font-semibold text-[#0E0F12] hover:bg-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Passer à la télécommande
          </button>
        </div>
      </div>

      {/* Metadata fields */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="sm:col-span-2 block space-y-1">
          <span className="text-xs font-medium text-[#A1A1AA]">Titre du document</span>
          <input
            type="text"
            value={document.title}
            onChange={(e) => onUpdate({ title: e.target.value, updatedAt: Date.now() })}
            placeholder="Titre de la chanson ou du discours"
            className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2 text-sm font-medium text-white placeholder-[#71717A] outline-none focus:border-amber-500"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-[#A1A1AA]">Catégorie</span>
          <select
            value={document.category}
            onChange={(e) =>
              onUpdate({
                category: e.target.value as DocumentCategory,
                updatedAt: Date.now(),
              })
            }
            className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
          >
            <option value="chanson">Chanson</option>
            <option value="discours">Discours</option>
            <option value="animation">Animation</option>
          </select>
        </label>
      </div>

      <label className="block space-y-1">
        <span className="text-xs font-medium text-[#A1A1AA]">Auteur / Contexte</span>
        <input
          type="text"
          value={document.author}
          onChange={(e) => onUpdate({ author: e.target.value, updatedAt: Date.now() })}
          placeholder="Ex. : Artiste, soirée karaoké, cérémonie…"
          className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3.5 py-2 text-sm text-[#E4E4E7] placeholder-[#71717A] outline-none focus:border-amber-500"
        />
      </label>

      {/* Quick section marker helpers */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="mr-1 text-xs text-[#A1A1AA]">Insérer une balise :</span>
        {['Couplet', 'Refrain', 'Pont', 'Intro', 'Conclusion'].map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => insertSectionTag(tag)}
            className="rounded-md border border-[#2C303B] bg-[#121419] px-2.5 py-1 text-xs font-medium text-[#D4D4D8] hover:border-amber-500/50 hover:text-amber-300 transition-colors cursor-pointer"
          >
            [{tag}]
          </button>
        ))}
      </div>

      {/* Main script editor */}
      <textarea
        value={document.content}
        onChange={(e) => onUpdate({ content: e.target.value, updatedAt: Date.now() })}
        placeholder="Écrivez ou collez vos paroles et votre discours ici…"
        className="min-h-[360px] flex-1 resize-none rounded-lg border border-[#2C303B] bg-[#0E0F12] p-4 font-sans text-sm leading-7 text-[#F4F4F5] placeholder-[#71717A] outline-none focus:border-amber-500"
      />
    </div>
  );
};
