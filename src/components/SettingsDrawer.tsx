import React from 'react';
import { AlignCenter, AlignLeft } from 'lucide-react';
import { COLOR_PRESETS, PromptSettings, ScriptFont } from '../types';

interface SettingsDrawerProps {
  settings: PromptSettings;
  isPartition?: boolean;
  isGuitarPro?: boolean;
  hasChords?: boolean;
  transpose?: number;
  bpm?: number;
  onTransposeChange?: (next: number) => void;
  onBpmChange?: (next: number) => void;
  onChange: (patch: Partial<PromptSettings>) => void;
}

const FONT_OPTIONS: Array<{ value: ScriptFont; label: string }> = [
  { value: 'display', label: 'Moderne' },
  { value: 'sans', label: 'Douce' },
  { value: 'mono', label: 'Fixe' },
];

export const SettingsDrawer: React.FC<SettingsDrawerProps> = ({
  settings,
  isPartition = false,
  isGuitarPro = false,
  hasChords = false,
  transpose = 0,
  bpm,
  onTransposeChange,
  onBpmChange,
  onChange,
}) => {
  const effectiveBpm = bpm || settings.metronomeBpm;

  const sharedPerformanceSection = (
    <div className="space-y-3 border-t border-[#262932] pt-5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-[#D4D4D8]">Compte à rebours</span>
        <div className="flex items-center rounded-lg border border-[#2C303B] bg-[#0E0F12] p-0.5">
          {[0, 3, 5].map((sec) => (
            <button
              key={sec}
              type="button"
              onClick={() => onChange({ countdownSeconds: sec })}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                settings.countdownSeconds === sec
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {sec === 0 ? 'Off' : `${sec} s`}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
        <span>Métronome visuel</span>
        <input
          type="checkbox"
          checked={settings.metronomeEnabled}
          onChange={(e) => onChange({ metronomeEnabled: e.target.checked })}
          className="h-4 w-4 accent-amber-500 cursor-pointer"
        />
      </label>

      {settings.metronomeEnabled && (
        <div className="space-y-2.5 pt-1">
          <div className="flex items-center justify-between text-xs text-[#A1A1AA]">
            <span>Tempo</span>
            <span className="font-mono text-[#F4F4F5] tabular-nums">{effectiveBpm} BPM</span>
          </div>
          <input
            type="range"
            min={40}
            max={220}
            step={2}
            value={effectiveBpm}
            onChange={(e) => {
              const v = Number(e.target.value);
              onChange({ metronomeBpm: v });
              onBpmChange?.(v);
            }}
            className="studio-slider w-full"
          />
          <label className="flex items-center justify-between text-xs text-[#A1A1AA] cursor-pointer">
            <span>Bip sonore (métronome)</span>
            <input
              type="checkbox"
              checked={settings.metronomeSound}
              onChange={(e) => onChange({ metronomeSound: e.target.checked })}
              className="h-4 w-4 accent-amber-500 cursor-pointer"
            />
          </label>
        </div>
      )}
    </div>
  );

  if (isGuitarPro) {
    return (
      <div className="space-y-6 rounded-xl border border-[#262932] bg-[#16181D] p-5 text-sm">
        <div>
          <h3 className="text-sm font-semibold text-white">Réglages Guitar Pro</h3>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Tempo audio, zoom de la tablature et mode nuit pour la scène ou la TV.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
              <span>Vitesse de lecture audio</span>
              <span className="font-mono text-amber-300 tabular-nums">
                {Math.round((settings.tabSpeed || 1) * 100)} %
              </span>
            </div>
            <input
              type="range"
              min={0.4}
              max={1.8}
              step={0.05}
              value={settings.tabSpeed || 1}
              onChange={(e) => onChange({ tabSpeed: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <div className="flex items-center justify-between text-[11px] text-[#71717A]">
              <button
                type="button"
                onClick={() => onChange({ tabSpeed: 0.75 })}
                className="hover:text-white cursor-pointer"
              >
                75%
              </button>
              <button
                type="button"
                onClick={() => onChange({ tabSpeed: 1.0 })}
                className="hover:text-white cursor-pointer"
              >
                100%
              </button>
              <button
                type="button"
                onClick={() => onChange({ tabSpeed: 1.25 })}
                className="hover:text-white cursor-pointer"
              >
                125%
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
              <span>Zoom de la tablature</span>
              <span className="font-mono text-[#F4F4F5] tabular-nums">
                {settings.partitionZoom} %
              </span>
            </div>
            <input
              type="range"
              min={50}
              max={145}
              step={5}
              value={settings.partitionZoom}
              onChange={(e) => onChange({ partitionZoom: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-[#262932] pt-5">
          <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
            <span>Mode sombre (inverser fond blanc)</span>
            <input
              type="checkbox"
              checked={settings.partitionInvert}
              onChange={(e) => onChange({ partitionInvert: e.target.checked })}
              className="h-4 w-4 accent-amber-500 cursor-pointer"
            />
          </label>
        </div>

        {sharedPerformanceSection}
      </div>
    );
  }

  if (isPartition) {
    return (
      <div className="space-y-6 rounded-xl border border-[#262932] bg-[#16181D] p-5 text-sm">
        <div>
          <h3 className="text-sm font-semibold text-white">Réglages de la partition</h3>
          <p className="mt-1 text-xs text-[#A1A1AA]">
            Ajustez le zoom, la vitesse et le contraste pour la scène ou la télévision.
          </p>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
              <span>Vitesse de défilement</span>
              <span className="font-mono text-[#F4F4F5] tabular-nums">{settings.speed} px/s</span>
            </div>
            <input
              type="range"
              min={8}
              max={180}
              step={2}
              value={settings.speed}
              onChange={(e) => onChange({ speed: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
              <span>Zoom de la partition</span>
              <span className="font-mono text-[#F4F4F5] tabular-nums">
                {settings.partitionZoom} %
              </span>
            </div>
            <input
              type="range"
              min={45}
              max={140}
              step={5}
              value={settings.partitionZoom}
              onChange={(e) => onChange({ partitionZoom: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs text-[#D4D4D8]">
              <span>Espace entre les pages</span>
              <span className="font-mono text-[#F4F4F5] tabular-nums">
                {settings.partitionPageGap} px
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={64}
              step={4}
              value={settings.partitionPageGap}
              onChange={(e) => onChange({ partitionPageGap: Number(e.target.value) })}
              className="studio-slider w-full"
            />
          </div>
        </div>

        <div className="space-y-3 border-t border-[#262932] pt-5">
          <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
            <span>Mode sombre (inverser fond blanc)</span>
            <input
              type="checkbox"
              checked={settings.partitionInvert}
              onChange={(e) => onChange({ partitionInvert: e.target.checked })}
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
        </div>

        {sharedPerformanceSection}
      </div>
    );
  }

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

      {/* Chords & Transposition */}
      {hasChords && (
        <div className="space-y-3 border-t border-[#262932] pt-5">
          <label className="flex items-center justify-between text-xs text-[#D4D4D8] cursor-pointer">
            <span>Afficher les accords (ChordPro)</span>
            <input
              type="checkbox"
              checked={settings.showChords}
              onChange={(e) => onChange({ showChords: e.target.checked })}
              className="h-4 w-4 accent-amber-500 cursor-pointer"
            />
          </label>
          {settings.showChords && onTransposeChange && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[#A1A1AA]">Transposition</span>
              <div className="flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#0E0F12] p-0.5">
                <button
                  type="button"
                  onClick={() => onTransposeChange(Math.max(-6, transpose - 1))}
                  className="h-7 rounded px-2 text-xs font-semibold text-[#D4D4D8] hover:bg-[#262932] hover:text-white cursor-pointer"
                >
                  -1
                </button>
                <span className="min-w-[44px] text-center font-mono text-xs text-amber-400 tabular-nums">
                  {transpose > 0 ? `+${transpose}` : transpose}
                </span>
                <button
                  type="button"
                  onClick={() => onTransposeChange(Math.min(6, transpose + 1))}
                  className="h-7 rounded px-2 text-xs font-semibold text-[#D4D4D8] hover:bg-[#262932] hover:text-white cursor-pointer"
                >
                  +1
                </button>
              </div>
            </div>
          )}
        </div>
      )}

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
      </div>

      {sharedPerformanceSection}
    </div>
  );
};
