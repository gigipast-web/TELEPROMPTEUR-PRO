import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ExternalLink,
  Music,
  Pause,
  Play,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { deleteAudioTrack, loadAudioTrack, saveAudioTrack } from '../utils/audioStore';
import {
  BackingStyle,
  BackingTrackEngine,
  getEffectiveProgression,
} from '../utils/backingSynth';

interface AudioTrackBarProps {
  docId: string;
  content: string;
  bpm?: number;
  defaultBpm?: number;
  transpose?: number;
  audioName?: string;
  isPlaying: boolean;
  resetSignal: number;
  activeLineIndex?: number;
  canExportMusicAI?: boolean;
  onAttachAudioName: (name: string | undefined) => void;
  onOpenMusicAIExport?: () => void;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioTrackBar: React.FC<AudioTrackBarProps> = ({
  docId,
  content,
  bpm,
  defaultBpm = 96,
  transpose = 0,
  audioName,
  isPlaying,
  resetSignal,
  canExportMusicAI = true,
  onAttachAudioName,
  onOpenMusicAIExport,
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);

  // Zero-cost local Web Audio backing track state
  const [synthEnabled, setSynthEnabled] = useState(false);
  const [synthPreviewing, setSynthPreviewing] = useState(false);
  const [backingStyle, setBackingStyle] = useState<BackingStyle>('acoustic');
  const [fallbackMood, setFallbackMood] = useState<'major' | 'minor'>('major');
  const [chordDisplay, setChordDisplay] = useState<{ current: string; next: string }>({
    current: '',
    next: '',
  });

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const engineRef = useRef<BackingTrackEngine | null>(null);

  const effectiveBpm = bpm && bpm >= 40 ? bpm : defaultBpm;

  const { steps: progression, isFallback } = useMemo(
    () => getEffectiveProgression(content, transpose, fallbackMood),
    [content, transpose, fallbackMood]
  );

  // Sync displayed initial chord
  useEffect(() => {
    const first = progression[0]?.chord || 'C';
    const second = progression[1]?.chord || first;
    setChordDisplay({ current: first, next: second });
  }, [progression]);

  // Create/dispose Web Audio engine once
  useEffect(() => {
    const engine = new BackingTrackEngine();
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  // Configure engine whenever parameters change
  useEffect(() => {
    engineRef.current?.configure({
      progression,
      bpm: effectiveBpm,
      style: backingStyle,
      volume: Math.min(1, volume * 0.65),
      muted,
      onChordChange: (_idx, current, next) => {
        setChordDisplay({ current, next });
      },
    });
  }, [progression, effectiveBpm, backingStyle, volume, muted]);

  // Stop local synth preview when switching documents or attaching an MP3
  useEffect(() => {
    setSynthPreviewing(false);
    engineRef.current?.reset();
  }, [docId, audioUrl]);

  // Start/stop local synth in sync with teleprompter playback (or manual preview)
  useEffect(() => {
    const shouldPlay = synthEnabled && !audioUrl && (isPlaying || synthPreviewing);
    if (shouldPlay) {
      engineRef.current?.start();
    } else {
      engineRef.current?.stop();
    }
  }, [synthEnabled, audioUrl, isPlaying, synthPreviewing]);

  // Reset local synth when teleprompter resets
  useEffect(() => {
    engineRef.current?.reset();
  }, [resetSignal]);

  // Load audio blob from IndexedDB for current document
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;
    setCurrentTime(0);
    setDuration(0);

    loadAudioTrack(docId).then((blob) => {
      if (!active) return;
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setAudioUrl(createdUrl);
      } else {
        setAudioUrl(null);
      }
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [docId]);

  // Sync play/pause with teleprompter for attached MP3/WAV
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !audioUrl) return;
    if (isPlaying) {
      el.play().catch(() => {
        // Autoplay restriction handled gracefully
      });
    } else {
      el.pause();
    }
  }, [isPlaying, audioUrl]);

  // Reset audio position when teleprompter resets
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = 0;
    setCurrentTime(0);
  }, [resetSignal]);

  // Volume & mute sync
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = muted ? 0 : volume;
  }, [volume, muted]);

  const handleFilePick = async (file: File) => {
    await saveAudioTrack(docId, file);
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const nextUrl = URL.createObjectURL(file);
    setAudioUrl(nextUrl);
    setCurrentTime(0);
    setSynthPreviewing(false);
    onAttachAudioName(file.name);
  };

  const handleRemove = async () => {
    const el = audioRef.current;
    if (el) {
      el.pause();
      el.currentTime = 0;
    }
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setCurrentTime(0);
    setDuration(0);
    await deleteAudioTrack(docId);
    onAttachAudioName(undefined);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262932] bg-[#16181D] px-4 py-2.5 text-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*,.mp3,.wav,.m4a,.ogg"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handleFilePick(file);
          e.target.value = '';
        }}
      />

      {audioUrl ? (
        <>
          <audio
            ref={audioRef}
            src={audioUrl}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onEnded={() => setCurrentTime(duration)}
          />

          <div className="flex min-w-0 items-center gap-2.5">
            <Music className="h-4 w-4 shrink-0 text-amber-400" />
            <span className="max-w-[180px] truncate font-medium text-white">
              {audioName || 'Bande-son attachée'}
            </span>
          </div>

          <div className="flex min-w-[200px] flex-1 items-center gap-2.5">
            <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums">
              {formatTime(currentTime)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.1}
              value={Math.min(currentTime, duration || 1)}
              onChange={(e) => {
                const t = Number(e.target.value);
                setCurrentTime(t);
                if (audioRef.current) audioRef.current.currentTime = t;
              }}
              className="studio-slider flex-1"
              aria-label="Position audio"
            />
            <span className="font-mono text-[11px] text-[#A1A1AA] tabular-nums">
              {formatTime(duration)}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="rounded-md p-1.5 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
              aria-label={muted ? 'Activer le son' : 'Couper le son'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={muted ? 0 : volume}
              onChange={(e) => {
                setMuted(false);
                setVolume(Number(e.target.value));
              }}
              className="studio-slider w-20"
              aria-label="Volume"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-md border border-[#2C303B] bg-[#1C1F26] px-2.5 py-1 text-[11px] font-medium text-[#D4D4D8] hover:text-white cursor-pointer"
            >
              Changer
            </button>
            <button
              type="button"
              onClick={() => void handleRemove()}
              className="rounded-md p-1.5 text-[#A1A1AA] hover:bg-red-500/15 hover:text-red-400 cursor-pointer"
              title="Retirer la piste audio"
              aria-label="Retirer la piste audio"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      ) : (
        <div className="flex w-full flex-wrap items-center justify-between gap-2.5">
          {/* Left: local zero-cost Web Audio chord backing track */}
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 text-[#D4D4D8] cursor-pointer">
              <input
                type="checkbox"
                checked={synthEnabled}
                onChange={(e) => {
                  const next = e.target.checked;
                  setSynthEnabled(next);
                  if (!next) setSynthPreviewing(false);
                }}
                className="h-3.5 w-3.5 accent-amber-500 cursor-pointer"
              />
              <span className="font-medium text-white">Accompagnement local</span>
            </label>

            {synthEnabled ? (
              <>
                <select
                  value={backingStyle}
                  onChange={(e) => setBackingStyle(e.target.value as BackingStyle)}
                  className="rounded-md border border-[#2C303B] bg-[#0E0F12] px-2 py-1 text-xs text-white outline-none focus:border-amber-500 cursor-pointer"
                  aria-label="Style d'accompagnement"
                >
                  <option value="acoustic">Guitare acoustique</option>
                  <option value="piano">Piano doux</option>
                  <option value="pop">Pop / Rock</option>
                  <option value="pad">Nappe / Ballade</option>
                </select>

                {isFallback && (
                  <select
                    value={fallbackMood}
                    onChange={(e) => setFallbackMood(e.target.value as 'major' | 'minor')}
                    className="rounded-md border border-[#2C303B] bg-[#0E0F12] px-2 py-1 text-xs text-white outline-none focus:border-amber-500 cursor-pointer"
                    aria-label="Grille d'accords par défaut"
                    title="Aucun accord détecté dans le texte : grille par défaut"
                  >
                    <option value="major">Majeur (C-G-Am-F)</option>
                    <option value="minor">Mineur (Am-F-C-G)</option>
                  </select>
                )}

                <span className="rounded-md border border-amber-500/30 bg-amber-500/10 px-2 py-1 font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                  {chordDisplay.current} → {chordDisplay.next} · {effectiveBpm} BPM
                </span>

                <button
                  type="button"
                  disabled={isPlaying}
                  onClick={() => setSynthPreviewing((p) => !p)}
                  className="inline-flex items-center gap-1 rounded-md border border-[#343946] bg-[#1C1F26] px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#262A34] disabled:opacity-70 disabled:cursor-default cursor-pointer"
                  title={isPlaying ? 'Synchronisé avec la lecture du téléprompteur' : 'Tester la boucle d’accords'}
                >
                  {isPlaying ? (
                    <>
                      <Music className="h-3 w-3 text-emerald-400" />
                      <span>Synchro</span>
                    </>
                  ) : synthPreviewing ? (
                    <>
                      <Pause className="h-3 w-3 text-amber-400" />
                      <span>Stop</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3 w-3 text-amber-400" />
                      <span>Tester</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="rounded-md p-1 text-[#A1A1AA] hover:bg-[#262932] hover:text-white cursor-pointer"
                  aria-label={muted ? 'Activer le son' : 'Couper le son'}
                >
                  {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    setMuted(false);
                    setVolume(Number(e.target.value));
                  }}
                  className="studio-slider w-16"
                  aria-label="Volume d'accompagnement"
                />
              </>
            ) : (
              <span className="text-[#71717A] hidden sm:inline">
                (boucle d’accords gratuite hors ligne)
              </span>
            )}
          </div>

          {/* Right: free Suno / Udio bridge + MP3 attach */}
          <div className="flex flex-wrap items-center gap-2">
            {canExportMusicAI && onOpenMusicAIExport && (
              <button
                type="button"
                onClick={onOpenMusicAIExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 font-medium text-amber-300 hover:bg-amber-500/20 transition-colors cursor-pointer"
                title="Copier les paroles et le style pour générer un MP3 gratuitement sur Suno ou Udio"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Suno / Udio (gratuit)</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-1.5 font-medium text-[#F4F4F5] hover:bg-[#262A34] transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5 text-amber-400" />
              <span>Attacher un MP3 / WAV</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
