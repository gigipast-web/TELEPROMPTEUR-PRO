import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FileMusic, Loader2, Volume2, VolumeX } from 'lucide-react';
import type { AlphaTabApi } from '@coderline/alphatab';
import { PromptSettings } from '../types';
import { CountdownOverlay } from './CountdownOverlay';

interface TrackInfo {
  index: number;
  name: string;
}

interface GuitarProCanvasProps {
  title: string;
  fileData: Uint8Array | null;
  fileName?: string;
  selectedTrackIndex?: number;
  onTrackChange?: (trackIndex: number) => void;
  isPlaying: boolean;
  resetSignal?: number;
  scrollProgress?: number;
  settings: PromptSettings;
  countdownValue?: number | null;
  onCancelCountdown?: () => void;
  isTVView?: boolean;
  defaultMuted?: boolean;
  muted?: boolean;
  onMutedChange?: (muted: boolean) => void;
  soundUnlockSignal?: number;
  tooLargeForCast?: boolean;
  onScrollChange?: (progress: number, trackIndex: number) => void;
  onPlaybackEnd?: () => void;
  onTracksLoaded?: (tracks: TrackInfo[], bpm: number) => void;
  className?: string;
}

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${String(sec).padStart(2, '0')}`;
}

export const GuitarProCanvas: React.FC<GuitarProCanvasProps> = ({
  title,
  fileData,
  fileName,
  selectedTrackIndex = 0,
  onTrackChange,
  isPlaying,
  resetSignal = 0,
  scrollProgress = 0,
  settings,
  countdownValue = null,
  onCancelCountdown,
  isTVView = false,
  defaultMuted = false,
  muted,
  onMutedChange,
  soundUnlockSignal = 0,
  tooLargeForCast = false,
  onScrollChange,
  onPlaybackEnd,
  onTracksLoaded,
  className = '',
}) => {
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const alphaTabHostRef = useRef<HTMLDivElement | null>(null);
  const apiRef = useRef<AlphaTabApi | null>(null);

  const [isLoadingScore, setIsLoadingScore] = useState(false);
  const [isPlayerReady, setIsPlayerReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tracks, setTracks] = useState<TrackInfo[]>([]);
  const [currentTrack, setCurrentTrack] = useState<number>(selectedTrackIndex);
  const [tempoBpm, setTempoBpm] = useState<number>(120);
  const [currentTimeMs, setCurrentTimeMs] = useState<number>(0);
  const [endTimeMs, setEndTimeMs] = useState<number>(0);
  const [internalMuted, setInternalMuted] = useState<boolean>(defaultMuted);
  const isMuted = typeof muted === 'boolean' ? muted : internalMuted;

  const setMutedValue = useCallback(
    (next: boolean) => {
      if (typeof muted !== 'boolean') {
        setInternalMuted(next);
      }
      onMutedChange?.(next);
    },
    [muted, onMutedChange]
  );

  const onPlaybackEndRef = useRef(onPlaybackEnd);
  onPlaybackEndRef.current = onPlaybackEnd;
  const onTracksLoadedRef = useRef(onTracksLoaded);
  onTracksLoadedRef.current = onTracksLoaded;
  const onScrollChangeRef = useRef(onScrollChange);
  onScrollChangeRef.current = onScrollChange;
  const selectedTrackRef = useRef(selectedTrackIndex);
  selectedTrackRef.current = selectedTrackIndex;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const tabSpeedRef = useRef(settings.tabSpeed || 1);
  tabSpeedRef.current = settings.tabSpeed || 1;
  const lastEmitRef = useRef(0);
  const isProgrammaticScrollRef = useRef(false);

  // Sync mute state
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    api.masterVolume = isMuted ? 0 : 1;
  }, [isMuted]);

  // Explicitly unlock Web Audio output after a user gesture (needed on TV browsers)
  useEffect(() => {
    if (soundUnlockSignal === 0) return;
    const api = apiRef.current;
    if (!api) return;
    try {
      api.player?.output?.activate();
      api.masterVolume = isMutedRef.current ? 0 : 1;
      if (isPlayingRef.current && api.isReadyForPlayback) {
        api.play();
      }
    } catch {
      // Ignore if audio context cannot be activated yet
    }
  }, [soundUnlockSignal]);

  // Initialize alphaTab and load the binary Guitar Pro file
  useEffect(() => {
    const host = alphaTabHostRef.current;
    const scrollEl = scrollContainerRef.current;
    if (!host || !scrollEl || !fileData || fileData.length === 0) {
      setTracks([]);
      setIsLoadingScore(false);
      setIsPlayerReady(false);
      setLoadError(null);
      return;
    }

    let cancelled = false;
    let instance: AlphaTabApi | null = null;
    setIsLoadingScore(true);
    setIsPlayerReady(false);
    setLoadError(null);
    setCurrentTimeMs(0);
    setEndTimeMs(0);

    // Clear previous DOM content inside host
    host.innerHTML = '';

    const boot = async () => {
      try {
        const alphaTab = await import('@coderline/alphatab');
        if (cancelled) return;

        const api = new alphaTab.AlphaTabApi(host, {
          core: {
            fontDirectory: '/alphatab/font/',
            useWorkers: false,
            enableLazyLoading: false,
          },
          display: {
            layoutMode: alphaTab.LayoutMode.Page,
            scale: Math.max(0.5, Math.min(1.5, (settings.partitionZoom || 92) / 100)),
            stretchForce: 0.9,
          },
          player: {
            playerMode: alphaTab.PlayerMode.EnabledSynthesizer,
            outputMode: alphaTab.PlayerOutputMode.WebAudioScriptProcessor,
            soundFont: '/alphatab/soundfont/sonivox.sf2',
            enableCursor: true,
            enableUserInteraction: true,
            scrollElement: scrollEl,
            scrollMode: alphaTab.ScrollMode.Continuous,
            scrollOffsetY: -48,
          },
        });

        instance = api;
        apiRef.current = api;
        api.masterVolume = isMutedRef.current ? 0 : 1;
        api.playbackSpeed = tabSpeedRef.current;

        api.scoreLoaded.on((score) => {
          if (cancelled) return;
          const loadedTracks: TrackInfo[] = (score.tracks || []).map((t, idx) => ({
            index: idx,
            name: (t.name && t.name.trim()) || `Piste ${idx + 1}`,
          }));
          setTracks(loadedTracks);
          const bpm = score.tempo && score.tempo > 0 ? Math.round(score.tempo) : 120;
          setTempoBpm(bpm);
          setIsLoadingScore(false);
          setLoadError(null);

          const clampedIdx = Math.max(
            0,
            Math.min(loadedTracks.length - 1, selectedTrackRef.current || 0)
          );
          setCurrentTrack(clampedIdx);
          onTracksLoadedRef.current?.(loadedTracks, bpm);

          if (clampedIdx !== 0 && score.tracks[clampedIdx]) {
            api.renderTracks([score.tracks[clampedIdx]]);
          }
        });

        api.error.on((err) => {
          if (cancelled) return;
          setIsLoadingScore(false);
          const message =
            err instanceof Error ? err.message : 'Format Guitar Pro non reconnu ou fichier corrompu.';
          setLoadError(message);
        });

        api.playerReady.on(() => {
          if (cancelled) return;
          setIsPlayerReady(true);
          api.playbackSpeed = tabSpeedRef.current;
          api.masterVolume = isMutedRef.current ? 0 : 1;
          if (isPlayingRef.current) {
            api.play();
          }
        });

        api.playerPositionChanged.on((args) => {
          if (cancelled) return;
          setCurrentTimeMs(args.currentTime);
          setEndTimeMs(args.endTime);
          if (args.endTime > 0) {
            const now = performance.now();
            if (now - lastEmitRef.current > 150) {
              lastEmitRef.current = now;
              const progress = Math.max(0, Math.min(1, args.currentTime / args.endTime));
              onScrollChangeRef.current?.(progress, selectedTrackRef.current);
            }
          }
        });

        api.playerFinished.on(() => {
          if (cancelled) return;
          onPlaybackEndRef.current?.();
        });

        // Clone bytes because loaders may read/detach buffers
        const bytesCopy = new Uint8Array(fileData);
        const ok = api.load(bytesCopy, [0]);
        if (!ok && !cancelled) {
          setIsLoadingScore(false);
          setLoadError(
            'Ce fichier n’a pas pu être ouvert. Formats acceptés : .gp, .gpx, .gp3, .gp4, .gp5, .gtp, .musicxml, .mxl.'
          );
        }
      } catch (err) {
        if (cancelled) return;
        setIsLoadingScore(false);
        setLoadError(
          err instanceof Error
            ? err.message
            : 'Erreur lors de l’initialisation du lecteur Guitar Pro.'
        );
      }
    };

    void boot();

    return () => {
      cancelled = true;
      if (instance) {
        try {
          instance.stop();
          instance.destroy();
        } catch {
          // Ignore teardown errors
        }
      }
      apiRef.current = null;
    };
  }, [fileData]);

  // React to selectedTrackIndex updates (from parent / TV sync / remote)
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !api.score || !api.score.tracks || api.score.tracks.length === 0) return;
    const clamped = Math.max(0, Math.min(api.score.tracks.length - 1, selectedTrackIndex));
    if (clamped !== currentTrack) {
      setCurrentTrack(clamped);
      api.renderTracks([api.score.tracks[clamped]]);
    }
  }, [selectedTrackIndex, currentTrack]);

  // React to play/pause prop changes
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !isPlayerReady) return;
    if (isPlaying) {
      try {
        api.player?.output?.activate();
      } catch {
        // Ignore if autoplay blocks activation before gesture
      }
      api.play();
    } else {
      api.pause();
    }
  }, [isPlaying, isPlayerReady]);

  // React to reset signal
  useEffect(() => {
    if (resetSignal === 0) return;
    const api = apiRef.current;
    if (api) {
      try {
        api.stop();
      } catch {
        // ignore
      }
    }
    if (scrollContainerRef.current) {
      isProgrammaticScrollRef.current = true;
      scrollContainerRef.current.scrollTop = 0;
      window.requestAnimationFrame(() => {
        isProgrammaticScrollRef.current = false;
      });
    }
    setCurrentTimeMs(0);
  }, [resetSignal]);

  // React to speed changes
  useEffect(() => {
    const api = apiRef.current;
    if (!api) return;
    const clampedSpeed = Math.max(0.4, Math.min(1.8, settings.tabSpeed || 1));
    api.playbackSpeed = clampedSpeed;
  }, [settings.tabSpeed]);

  // React to zoom / scale changes
  useEffect(() => {
    const api = apiRef.current;
    if (!api || !api.score) return;
    const desiredScale = Math.max(0.5, Math.min(1.5, (settings.partitionZoom || 92) / 100));
    if (Math.abs(api.settings.display.scale - desiredScale) > 0.01) {
      api.settings.display.scale = desiredScale;
      api.updateSettings();
      api.render();
    }
  }, [settings.partitionZoom]);

  // Manual scroll tracking when paused or user scrolls
  const handleManualScroll = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el || isProgrammaticScrollRef.current || isPlaying) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0) return;
    const now = performance.now();
    if (now - lastEmitRef.current > 100) {
      lastEmitRef.current = now;
      onScrollChangeRef.current?.(Math.max(0, Math.min(1, el.scrollTop / maxScroll)), currentTrack);
    }
  }, [isPlaying, currentTrack]);

  // External scroll sync on TV view when paused
  useEffect(() => {
    if (!isTVView || isPlaying) return;
    const el = scrollContainerRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollHeight - el.clientHeight);
    if (maxScroll <= 0) return;
    const targetTop = scrollProgress * maxScroll;
    if (Math.abs(el.scrollTop - targetTop) > 24) {
      isProgrammaticScrollRef.current = true;
      el.scrollTop = targetTop;
      window.requestAnimationFrame(() => {
        isProgrammaticScrollRef.current = false;
      });
    }
  }, [isTVView, isPlaying, scrollProgress]);

  const handleSelectTrack = (idx: number) => {
    setCurrentTrack(idx);
    onTrackChange?.(idx);
    const api = apiRef.current;
    if (api?.score?.tracks[idx]) {
      api.renderTracks([api.score.tracks[idx]]);
    }
  };

  const flipTransform = [
    settings.flipHorizontal ? 'scaleX(-1)' : '',
    settings.flipVertical ? 'scaleY(-1)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const effectiveBpm = Math.round(tempoBpm * (settings.tabSpeed || 1));
  const stageBg = settings.partitionInvert ? '#0A0B0E' : '#F8FAFC';

  if (tooLargeForCast) {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center bg-[#0E0F12] px-6 text-center text-[#A1A1AA] ${className}`}
      >
        <FileMusic className="h-10 w-10 text-amber-400" />
        <p className="mt-3 text-sm font-semibold text-white">{title}</p>
        <p className="mt-1 max-w-md text-xs">
          Ce fichier Guitar Pro dépasse la taille maximale de transfert direct vers la télévision.
          Lisez-le sur l’ordinateur ou partagez l’onglet via Chrome → Caster.
        </p>
      </div>
    );
  }

  if (!fileData) {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center bg-[#0E0F12] px-6 text-center text-[#A1A1AA] ${className}`}
      >
        <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
        <p className="mt-3 text-sm font-medium text-white">Chargement de la tablature…</p>
        <p className="mt-1 text-xs">
          {fileName ? `Ouverture de ${fileName}…` : 'En attente du fichier Guitar Pro.'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden select-none ${className}`}
      style={{ backgroundColor: stageBg }}
    >
      {/* Top playback progress bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-30 h-1 bg-black/15">
        <div
          className="h-full transition-all duration-150"
          style={{
            width: `${
              endTimeMs > 0
                ? Math.round(Math.max(0, Math.min(1, currentTimeMs / endTimeMs)) * 100)
                : Math.round(Math.max(0, Math.min(1, scrollProgress)) * 100)
            }%`,
            backgroundColor: settings.highlightColor,
          }}
        />
      </div>

      {/* Compact studio track & audio bar */}
      {!isTVView && (
        <div className="absolute top-2.5 left-3 right-3 z-20 flex flex-wrap items-center justify-between gap-2 pointer-events-none">
          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/15 bg-[#0E0F12]/90 px-2.5 py-1.5 backdrop-blur-md shadow-lg">
            {tracks.length > 0 && (
              <select
                value={currentTrack}
                onChange={(e) => handleSelectTrack(Number(e.target.value))}
                className="max-w-[200px] rounded bg-[#1C1F26] px-2 py-1 text-xs font-medium text-white outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
                aria-label="Choisir la piste Guitar Pro"
              >
                {tracks.map((t) => (
                  <option key={t.index} value={t.index}>
                    {t.index + 1}. {t.name}
                  </option>
                ))}
              </select>
            )}
            <span className="font-mono text-[11px] text-amber-300 tabular-nums">
              {effectiveBpm} BPM
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-2 rounded-lg border border-white/15 bg-[#0E0F12]/90 px-2.5 py-1.5 backdrop-blur-md shadow-lg">
            <span className="font-mono text-[11px] text-zinc-200 tabular-nums">
              {formatTime(currentTimeMs)} / {formatTime(endTimeMs)}
            </span>
            <button
              type="button"
              onClick={() => setMutedValue(!isMuted)}
              className="inline-flex h-6 w-6 items-center justify-center rounded text-zinc-300 hover:bg-white/15 hover:text-white cursor-pointer"
              title={isMuted ? 'Activer le son' : 'Couper le son'}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
            >
              {isMuted ? <VolumeX className="h-3.5 w-3.5 text-amber-400" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>
      )}

      {/* Loading / error overlays */}
      {isLoadingScore && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0E0F12]/90 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
          <p className="mt-3 text-sm font-medium text-white">Rendu de la tablature Guitar Pro…</p>
          <p className="mt-1 text-xs text-[#A1A1AA]">Préparation des pistes et des instruments</p>
        </div>
      )}

      {loadError && (
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#0E0F12] px-6 text-center">
          <FileMusic className="h-10 w-10 text-red-400" />
          <p className="mt-3 text-sm font-semibold text-white">Impossible d’afficher ce fichier</p>
          <p className="mt-1 max-w-md text-xs text-[#A1A1AA]">{loadError}</p>
        </div>
      )}

      {/* Bounded scrollable alphaTab surface */}
      <div
        ref={scrollContainerRef}
        onScroll={handleManualScroll}
        className={`absolute inset-0 overflow-y-auto overflow-x-auto no-scrollbar ${
          isTVView ? 'pt-4' : 'pt-14'
        } pb-[28vh]`}
        style={{
          transform: flipTransform || undefined,
          transformOrigin: 'center center',
        }}
      >
        <div
          ref={alphaTabHostRef}
          className="alphatab-surface mx-auto w-full max-w-[1160px] px-3 sm:px-6"
          style={{
            filter: settings.partitionInvert
              ? 'invert(1) hue-rotate(180deg) contrast(1.06)'
              : 'none',
          }}
        />
      </div>

      <CountdownOverlay value={countdownValue} onCancel={onCancelCountdown} />
    </div>
  );
};
