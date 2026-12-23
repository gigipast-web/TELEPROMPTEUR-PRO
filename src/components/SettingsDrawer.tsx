import React from 'react';
import { AlignCenter, AlignLeft } from 'lucide-react';
import { COLOR_PRESETS, PromptSettings, ScriptFont } from '../types';

interface SettingsDrawerProps {
  settings: PromptSettings;
  onChange: (patch: Partial<PromptSettings>) => void;
}

const FONT_OPTIONS: Array<{ value: ScriptFont; label: string }> = [
  { value: 'display', label: 'Moderne' },
  { value: 'sans', label: 'Douce' },
  { value: 'mono', label: 'Fixe' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({ settings, onChange }) => {
  return (
    <div className="space-y-6 rounded-xl border border-[#262932] bg-[#16181D] p-5 text-sm">
      <div>
        <h3 className="text-sm font-semibold text-white">Réglages d’affichage</h3>
        <p className="mt-1 text-xs text-[#A1A1AA]">
          Synchronisés en direct avec votre télévision.
        </p>
      </div>

      {/* Mode */}
      <div className="space-y-2">
        <label className="block text-xs font-medium text-[#D4D4D8]">Mode de projection</label>
        <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-1">
          <button
            type="button"
            onClick={() => onChange({ mode: 'teleprompter' })}
            className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
              settings.mode === 'teleprompter'
                ? 'bg-[#262932] text-white'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Téléprompteur
          </button>
          <button
            type="button"
            onClick={() => onChange({ mode: 'karaoke' })}
            className={`rounded-md py-2 text-xs font-medium transition-colors cursor-pointer ${
              settings.mode === 'karaoke'
                ? 'bg-amber-500/20 text-amber-300'
                : 'text-[#A1A1AA] hover:text-white'
            }`}
          >
            Karaoké
          </button>
        </div>
      </div>

      {/* Karaoke advance mode */}
      {settings.mode === 'karaoke' && (
        <div className="space-y-2">
          <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
            <span>Avance ligne par ligne</span>
            <input
              type="checkbox"
              checked={settings.karaokeAutoLines}
              onChange={(e) => onChange({ karaokeAutoLines: e.target.checked })}
              className="h-4 w-4 accent-amber-500 cursor-pointer"
            />
          </label>
          {settings.karaokeAutoLines && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
                <span>Cadence par ligne</span>
                <span className="font-mono text-[#F4F4F5] tabular-nums">
                  {settings.karaokeTempo.toFixed(1)} s
                </span>
              </div>
              <input
                type="range"
                min={1.2}
                max={10}
                step={0.2}
                value={settings.karaokeTempo}
                onChange={(e) => onChange({ karaokeTempo: Number(e.target.value) })}
                className="studio-slider w-full"
              />
            </div>
          )}
        </div>
      )}

      {/* Typography Sliders */}
      <div className="space-y-4 border-t border-[#262932] pt-5">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
            <span>Vitesse de défilement</span>
            <span className="font-mono text-[#F4F4F5] tabular-nums">{settings.speed} px/s</span>
          </div>
          <input
            type="range"
            min={10}
            max={200}
            step={2}
            value={settings.speed}
            onChange={(e) => onChange({ speed: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
            <span>Taille des caractères</span>
            <span className="font-mono text-[#F4F4F5] tabular-nums">{settings.fontSize} px</span>
          </div>
          <input
            type="range"
            min={24}
            max={96}
            step={2}
            value={settings.fontSize}
            onChange={(e) => onChange({ fontSize: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
            <span>Interligne</span>
            <span className="font-mono text-[#F4F4F5] tabular-nums">
              {settings.lineHeight.toFixed(2)}
            </span>
          </div>
          <input
            type="range"
            min={1.15}
            max={2.1}
            step={0.05}
            value={settings.lineHeight}
            onChange={(e) => onChange({ lineHeight: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
            <span>Marges latérales</span>
            <span className="font-mono text-[#F4F4F5] tabular-nums">{settings.marginX} %</span>
          </div>
          <input
            type="range"
            min={4}
            max={26}
            step={1}
            value={settings.marginX}
            onChange={(e) => onChange({ marginX: Number(e.target.value) })}
            className="studio-slider w-full"
          />
        </div>
      </div>

      {/* Font & Alignment */}
      <div className="space-y-3 border-t border-[#262932] pt-5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#D4D4D8]">Police</span>
          <div className="flex items-center rounded-lg border border-[#2C303B] bg-[#0E0F12] p-0.5">
            {FONT_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ fontFamily: opt.value })}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                  settings.fontFamily === opt.value
                    ? 'bg-[#262932] text-white'
                    : 'text-[#A1A1AA] hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-[#D4D4D8]">Alignement</span>
          <div className="flex items-center rounded-lg border border-[#2C303B] bg-[#0E0F12] p-0.5">
            <button
              type="button"
              onClick={() => onChange({ textAlign: 'left' })}
              className={`inline-flex h-7 w-9 items-center justify-center rounded-md transition-colors cursor-pointer ${
                settings.textAlign === 'left'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
              title="Aligner à gauche"
              aria-label="Aligner à gauche"
            >
              <AlignLeft className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onChange({ textAlign: 'center' })}
              className={`inline-flex h-7 w-9 items-center justify-center rounded-md transition-colors cursor-pointer ${
                settings.textAlign === 'center'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
              title="Centrer"
              aria-label="Centrer"
            >
              <AlignCenter className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Color Presets & Pickers */}
      <div className="space-y-3 border-t border-[#262932] pt-5">
        <span className="block text-xs font-medium text-[#D4D4D8]">Thèmes de couleur</span>
        <div className="grid grid-cols-5 gap-2">
          {COLOR_PRESETS.map((preset) => {
            const active =
              settings.bgColor.toLowerCase() === preset.bgColor.toLowerCase() &&
              settings.textColor.toLowerCase() === preset.textColor.toLowerCase();
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() =>
                  onChange({
                    textColor: preset.textColor,
                    bgColor: preset.bgColor,
                    highlightColor: preset.highlightColor,
                  })
                }
                className={`group flex h-9 flex-col items-center justify-center rounded-lg border transition-all cursor-pointer ${
                  active ? 'border-amber-500 scale-105' : 'border-[#2C303B] hover:border-[#52525B]'
                }`}
                style={{ backgroundColor: preset.bgColor }}
                title={preset.label}
                aria-label={preset.label}
              >
                <span
                  className="text-xs font-bold leading-none"
                  style={{ color: preset.textColor }}
                >
                  Aa
                </span>
                <span
                  className="mt-0.5 h-1 w-4 rounded-full"
                  style={{ backgroundColor: preset.highlightColor }}
                />
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <label className="flex flex-col gap-1 text-[11px] text-[#A1A1AA] cursor-pointer">
            <span>Texte</span>
            <input
              type="color"
              value={settings.textColor}
              onChange={(e) => onChange({ textColor: e.target.value })}
              className="h-8 w-full cursor-pointer rounded border border-[#2C303B] bg-transparent p-0.5"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-[#A1A1AA] cursor-pointer">
            <span>Fond</span>
            <input
              type="color"
              value={settings.bgColor}
              onChange={(e) => onChange({ bgColor: e.target.value })}
              className="h-8 w-full cursor-pointer rounded border border-[#2C303B] bg-transparent p-0.5"
            />
          </label>
          <label className="flex flex-col gap-1 text-[11px] text-[#A1A1AA] cursor-pointer">
            <span>Surlignage</span>
            <input
              type="color"
              value={settings.highlightColor}
              onChange={(e) => onChange({ highlightColor: e.target.value })}
              className="h-8 w-full cursor-pointer rounded border border-[#2C303B] bg-transparent p-0.5"
            />
          </label>
        </div>
      </div>

      {/* Reading Options */}
      <div className="space-y-3 border-t border-[#262932] pt-5">
        <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
          <span>Ligne active mise en évidence</span>
          <input
            type="checkbox"
            checked={settings.highlightActiveLine}
            onChange={(e) => onChange({ highlightActiveLine: e.target.checked })}
            className="h-4 w-4 accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
          <span>Estomper les autres lignes</span>
          <input
            type="checkbox"
            checked={settings.dimInactiveLines}
            onChange={(e) => onChange({ dimInactiveLines: e.target.checked })}
            className="h-4 w-4 accent-amber-500 cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
          <span>Repère de lecture horizontal</span>
          <input
            type="checkbox"
            checked={settings.showGuide}
            onChange={(e) => onChange({ showGuide: e.target.checked })}
            className="h-4 w-4 accent-amber-500 cursor-pointer"
          />
        </label>

        {settings.showGuide && settings.mode === 'teleprompter' && (
          <div className="space-y-1.5 pt-1">
            <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
              <span>Hauteur du repère</span>
              <span className="font-mono text-[#F4F4F5] tabular-nums">
                {settings.guidePosition} %
              </span>
            </div>
            <input
              type="range"
              min={20}
              max={62}
              step={2}
              value={settings.guidePosition}
              onChange={(e) => onChange({ guidePosition: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>
        )}
      </div>
    </div>
  );
};
