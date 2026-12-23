import React from 'react';
import {
  ChevronDown,
  ChevronUp,
  Contrast,
  FastForward,
  FlipHorizontal2,
  FlipVertical2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Rewind,
  RotateCcw,
} from 'lucide-react';
import { DisplayMode, PromptSettings } from '../types';

interface RemoteControlBarProps {
  isPlaying: boolean;
  isFullscreen: boolean;
  isPartition?: boolean;
  isGuitarPro?: boolean;
  settings: PromptSettings;
  onTogglePlay: () => void;
  onReset: () => void;
  onSpeedDelta: (delta: number) => void;
  onTabSpeedDelta?: (delta: number) => void;
  onKaraokeTempoDelta: (delta: number) => void;
  onFontSizeDelta: (delta: number) => void;
  onPartitionZoomDelta?: (delta: number) => void;
  onTogglePartitionInvert?: () => void;
  onToggleFlipH: () => void;
  onToggleFlipV: () => void;
  onToggleFullscreen: () => void;
  onModeChange: (mode: DisplayMode) => void;
  onPrevLine: () => void;
  onNextLine: () => void;
}

export const RemoteControlBar: React.FC<RemoteControlBarProps> = ({
  isPlaying,
  isFullscreen,
  isPartition = false,
  isGuitarPro = false,
  settings,
  onTogglePlay,
  onReset,
  onSpeedDelta,
  onTabSpeedDelta,
  onKaraokeTempoDelta,
  onFontSizeDelta,
  onPartitionZoomDelta,
  onTogglePartitionInvert,
  onToggleFlipH,
  onToggleFlipV,
  onToggleFullscreen,
  onModeChange,
  onPrevLine,
  onNextLine,
}) => {
  const isScore = isPartition || isGuitarPro;
  const isKaraokeAuto = !isScore && settings.mode === 'karaoke' && settings.karaokeAutoLines;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262932] bg-[#16181D] px-4 py-3">
      {/* Left: Transport & Step */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onReset}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#2C303B] bg-[#1C1F26] text-[#D4D4D8] hover:bg-[#262A34] hover:text-white transition-colors cursor-pointer"
          title="Revenir au début (R)"
          aria-label="Revenir au début"
        >
          <RotateCcw className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          className={`inline-flex h-10 items-center gap-2 rounded-lg px-5 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            isPlaying
              ? 'bg-[#F4F4F5] text-[#0E0F12] hover:bg-white'
              : 'bg-amber-500 text-[#0E0F12] hover:bg-amber-400'
          }`}
          title="Lecture / Pause (Espace)"
        >
          {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
          <span>{isPlaying ? 'Pause' : 'Lecture'}</span>
        </button>

        <div className="ml-1 flex items-center rounded-lg border border-[#2C303B] bg-[#121419] p-0.5">
          <button
            type="button"
            onClick={onPrevLine}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#A1A1AA] hover:bg-[#232630] hover:text-white transition-colors cursor-pointer"
            title={
              isGuitarPro
                ? 'Piste précédente'
                : isPartition
                  ? 'Page précédente'
                  : 'Ligne précédente'
            }
            aria-label={
              isGuitarPro
                ? 'Piste précédente'
                : isPartition
                  ? 'Page précédente'
                  : 'Ligne précédente'
            }
          >
            <ChevronUp className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onNextLine}
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#A1A1AA] hover:bg-[#232630] hover:text-white transition-colors cursor-pointer"
            title={
              isGuitarPro
                ? 'Piste suivante'
                : isPartition
                  ? 'Page suivante'
                  : 'Ligne suivante'
            }
            aria-label={
              isGuitarPro
                ? 'Piste suivante'
                : isPartition
                  ? 'Page suivante'
                  : 'Ligne suivante'
            }
          >
            <ChevronDown className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Center: Speed & Size/Zoom */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Speed control */}
        <div className="flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#121419] px-1.5 py-1">
          <button
            type="button"
            onClick={() =>
              isGuitarPro
                ? onTabSpeedDelta?.(-0.1)
                : isKaraokeAuto
                  ? onKaraokeTempoDelta(0.4)
                  : onSpeedDelta(-8)
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#D4D4D8] hover:bg-[#232630] hover:text-white transition-colors cursor-pointer"
            title="Ralentir (-)"
            aria-label="Ralentir"
          >
            <Rewind className="h-3.5 w-3.5" />
          </button>
          <span className="min-w-[66px] text-center font-mono text-xs font-medium text-[#F4F4F5] tabular-nums">
            {isGuitarPro
              ? `${Math.round((settings.tabSpeed || 1) * 100)} %`
              : isKaraokeAuto
                ? `${settings.karaokeTempo.toFixed(1)} s/l`
                : `${settings.speed} px/s`}
          </span>
          <button
            type="button"
            onClick={() =>
              isGuitarPro
                ? onTabSpeedDelta?.(0.1)
                : isKaraokeAuto
                  ? onKaraokeTempoDelta(-0.4)
                  : onSpeedDelta(8)
            }
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#D4D4D8] hover:bg-[#232630] hover:text-white transition-colors cursor-pointer"
            title="Accélérer (+)"
            aria-label="Accélérer"
          >
            <FastForward className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Font size A-/A+ or Partition/Tab zoom -/+ */}
        <div className="flex items-center gap-1 rounded-lg border border-[#2C303B] bg-[#121419] px-1.5 py-1">
          <button
            type="button"
            onClick={() => (isScore ? onPartitionZoomDelta?.(-10) : onFontSizeDelta(-4))}
            className="inline-flex h-8 px-2.5 items-center justify-center rounded-md text-xs font-semibold text-[#D4D4D8] hover:bg-[#232630] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={isScore ? 'Dézoomer' : 'Réduire le texte'}
          >
            {isScore ? 'Zoom -' : 'A-'}
          </button>
          <span className="min-w-[44px] text-center font-mono text-xs font-medium text-[#F4F4F5] tabular-nums">
            {isScore ? `${settings.partitionZoom}%` : settings.fontSize}
          </span>
          <button
            type="button"
            onClick={() => (isScore ? onPartitionZoomDelta?.(10) : onFontSizeDelta(4))}
            className="inline-flex h-8 px-2.5 items-center justify-center rounded-md text-xs font-semibold text-[#D4D4D8] hover:bg-[#232630] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            title={isScore ? 'Zoomer' : 'Agrandir le texte'}
          >
            {isScore ? 'Zoom +' : 'A+'}
          </button>
        </div>

        {/* Mode toggle or Night Mode for partition / Guitar Pro */}
        {isScore ? (
          <button
            type="button"
            onClick={onTogglePartitionInvert}
            className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              settings.partitionInvert
                ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
                : 'border-[#2C303B] bg-[#121419] text-[#D4D4D8] hover:bg-[#232630] hover:text-white'
            }`}
            title="Inverser fond blanc / noir pour la scène"
          >
            <Contrast className="h-3.5 w-3.5" />
            <span>Mode nuit</span>
          </button>
        ) : (
          <div className="flex items-center rounded-lg border border-[#2C303B] bg-[#121419] p-1">
            <button
              type="button"
              onClick={() => onModeChange('teleprompter')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.mode === 'teleprompter'
                  ? 'bg-[#262932] text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Téléprompteur
            </button>
            <button
              type="button"
              onClick={() => onModeChange('karaoke')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                settings.mode === 'karaoke'
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              Karaoké
            </button>
          </div>
        )}
      </div>

      {/* Right: Mirror flips & Fullscreen */}
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onToggleFlipH}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            settings.flipHorizontal
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
              : 'border-[#2C303B] bg-[#1C1F26] text-[#A1A1AA] hover:bg-[#262A34] hover:text-white'
          }`}
          title="Inverser horizontalement (H)"
          aria-label="Inverser horizontalement"
        >
          <FlipHorizontal2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleFlipV}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
            settings.flipVertical
              ? 'border-amber-500/60 bg-amber-500/15 text-amber-300'
              : 'border-[#2C303B] bg-[#1C1F26] text-[#A1A1AA] hover:bg-[#262A34] hover:text-white'
          }`}
          title="Inverser verticalement (V)"
          aria-label="Inverser verticalement"
        >
          <FlipVertical2 className="h-4 w-4" />
        </button>

        <button
          type="button"
          onClick={onToggleFullscreen}
          className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#2C303B] bg-[#1C1F26] px-3.5 text-xs font-medium text-[#E4E4E7] hover:bg-[#262A34] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          title="Plein écran (F)"
        >
          {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          <span className="hidden sm:inline">{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
        </button>
      </div>
    </div>
  );
};
