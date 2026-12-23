import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Maximize2, Minimize2, Play, Pause, Tv, Volume2, VolumeX, Wifi } from 'lucide-react';
import { BroadcastState, DEFAULT_SETTINGS } from '../types';
import { useBroadcastSync } from '../hooks/useBroadcastSync';
import { base64ToUint8Array } from '../utils/guitarProStore';
import { PromptCanvas } from './PromptCanvas';
import { PartitionCanvas } from './PartitionCanvas';
import { GuitarProCanvas } from './GuitarProCanvas';

export const TVReceiverView: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const initialRoom = (params.get('room') || '').toUpperCase().trim();

  const [roomId, setRoomId] = useState(initialRoom);
  const [roomInput, setRoomInput] = useState(initialRoom || 'TV-');
  const [remoteState, setRemoteState] = useState<BroadcastState | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(true);
  const [tvMuted, setTvMuted] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [soundUnlockSignal, setSoundUnlockSignal] = useState(0);

  const handleRemoteState = useCallback((state: BroadcastState) => {
    setRemoteState(state);
  }, []);

  const handleRemotePatch = useCallback((patch: Partial<BroadcastState>) => {
    setRemoteState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        ...patch,
        settings: patch.settings
          ? { ...prev.settings, ...patch.settings }
          : prev.settings,
      };
    });
  }, []);

  const handleRemoteScroll = useCallback((scrollProgress: number, activeLineIndex?: number) => {
    setRemoteState((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        scrollProgress,
        activeLineIndex:
          typeof activeLineIndex === 'number' ? activeLineIndex : prev.activeLineIndex,
      };
    });
  }, []);

  const { wsConnected, controllerCount, presentationConnected, sendCommand, requestState } =
    useBroadcastSync({
      roomId,
      role: 'tv',
      onRemoteState: handleRemoteState,
      onRemotePatch: handleRemotePatch,
      onRemoteScroll: handleRemoteScroll,
    });

  const guitarProBytes = useMemo(() => {
    if (remoteState?.kind !== 'guitarpro' || !remoteState.guitarProDataBase64) {
      return null;
    }
    try {
      return base64ToUint8Array(remoteState.guitarProDataBase64);
    } catch {
      return null;
    }
  }, [remoteState?.kind, remoteState?.docId, remoteState?.guitarProDataBase64]);

  useEffect(() => {
    if (roomId && wsConnected) {
      requestState();
    }
  }, [roomId, wsConnected, requestState]);

  // Auto-hide hover controls after 3s of mouse inactivity and unlock TV audio on first interaction
  useEffect(() => {
    let timer = window.setTimeout(() => setControlsVisible(false), 3000);
    const wake = () => {
      setControlsVisible(true);
      window.clearTimeout(timer);
      timer = window.setTimeout(() => setControlsVisible(false), 3000);
    };
    const unlockAudio = () => {
      setAudioUnlocked(true);
      setSoundUnlockSignal((n) => n + 1);
    };
    window.addEventListener('mousemove', wake);
    window.addEventListener('touchstart', wake);
    window.addEventListener('pointerdown', unlockAudio, { once: true });
    window.addEventListener('keydown', unlockAudio, { once: true });
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('mousemove', wake);
      window.removeEventListener('touchstart', wake);
      window.removeEventListener('pointerdown', unlockAudio);
      window.removeEventListener('keydown', unlockAudio);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    if (!roomId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target;
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return;
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar') {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        sendCommand('togglePlay');
      }
    };
    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [roomId, sendCommand]);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  };

  const handleJoinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = roomInput.toUpperCase().replace(/[^A-Z0-9-]/g, '').trim();
    if (!cleaned) return;
    setRoomId(cleaned);
    const url = new URL(window.location.href);
    url.searchParams.set('room', cleaned);
    window.history.replaceState({}, '', url.toString());
  };

  if (!roomId) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#000000] p-6 text-white">
        <form
          onSubmit={handleJoinSubmit}
          className="w-full max-w-md space-y-5 rounded-xl border border-[#262932] bg-[#16181D] p-8 text-center"
        >
          <Tv className="mx-auto h-10 w-10 text-amber-400" />
          <div>
            <h1 className="text-xl font-bold">Écran Télévision</h1>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Saisissez le code affiché sur votre ordinateur pour synchroniser le téléprompteur.
            </p>
          </div>
          <input
            type="text"
            value={roomInput}
            onChange={(e) => setRoomInput(e.target.value.toUpperCase())}
            placeholder="TV-1234"
            className="w-full rounded-lg border border-[#343946] bg-[#0E0F12] px-4 py-3 text-center font-mono text-2xl tracking-widest text-amber-400 outline-none focus:border-amber-500"
          />
          <button
            type="submit"
            className="w-full rounded-lg bg-amber-500 py-3 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 transition-colors cursor-pointer"
          >
            Connecter la télévision
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-black text-white">
      {remoteState ? (
        remoteState.kind === 'guitarpro' ? (
          <GuitarProCanvas
            title={remoteState.title}
            fileData={guitarProBytes}
            fileName={remoteState.guitarProFileName}
            selectedTrackIndex={remoteState.guitarProTrackIndex || 0}
            isPlaying={remoteState.isPlaying}
            scrollProgress={remoteState.scrollProgress}
            countdownValue={remoteState.countdownValue ?? null}
            settings={remoteState.settings || DEFAULT_SETTINGS}
            tooLargeForCast={remoteState.guitarProTooLarge}
            isTVView
            muted={tvMuted}
            onMutedChange={setTvMuted}
            soundUnlockSignal={soundUnlockSignal}
          />
        ) : remoteState.kind === 'partition' ? (
          <PartitionCanvas
            title={remoteState.title}
            pages={remoteState.partitionPages || []}
            isPlaying={remoteState.isPlaying}
            scrollProgress={remoteState.scrollProgress}
            activePageIndex={remoteState.activeLineIndex}
            countdownValue={remoteState.countdownValue ?? null}
            settings={remoteState.settings || DEFAULT_SETTINGS}
            isTVView
          />
        ) : (
          <PromptCanvas
            title={remoteState.title}
            content={remoteState.content}
            isPlaying={remoteState.isPlaying}
            scrollProgress={remoteState.scrollProgress}
            activeLineIndex={remoteState.activeLineIndex}
            transpose={remoteState.transpose || 0}
            countdownValue={remoteState.countdownValue ?? null}
            settings={remoteState.settings || DEFAULT_SETTINGS}
            isTVView
            onLineClick={(idx) => sendCommand('jumpLine', idx)}
          />
        )
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center">
          <Wifi className="h-10 w-10 text-amber-400" />
          <h1 className="mt-4 text-2xl font-bold tracking-tight">
            En attente de votre ordinateur
          </h1>
          <p className="mt-2 max-w-md text-sm text-[#A1A1AA]">
            Ouvrez Téléprompteur Pro sur votre ordinateur et sélectionnez la diffusion pour le code{' '}
            <span className="font-mono font-semibold text-amber-400">{roomId}</span>.
          </p>
        </div>
      )}

      {/* Subtle button when TV browser needs one click to unlock Guitar Pro audio */}
      {remoteState?.kind === 'guitarpro' && !audioUnlocked && !tvMuted && (
        <button
          type="button"
          onClick={() => {
            setAudioUnlocked(true);
            setSoundUnlockSignal((n) => n + 1);
          }}
          className="fixed bottom-5 left-5 z-30 inline-flex items-center gap-2 rounded-xl border border-amber-500/50 bg-[#0E0F12]/90 px-4 py-2.5 text-xs font-semibold text-amber-300 shadow-xl backdrop-blur-md hover:bg-[#1C1F26] cursor-pointer"
        >
          <Volume2 className="h-4 w-4" />
          <span>Activer le son sur la TV</span>
        </button>
      )}

      {/* Subtle transient TV overlay bar on hover/touch */}
      <div
        className={`fixed bottom-5 right-5 z-30 flex items-center gap-2 rounded-xl border border-white/15 bg-black/75 px-3 py-2 backdrop-blur-md transition-opacity duration-300 ${
          controlsVisible ? 'opacity-100' : 'pointer-events-none opacity-0'
        }`}
      >
        <span className="flex items-center gap-1.5 pr-2 font-mono text-xs text-zinc-300">
          {(controllerCount > 0 || presentationConnected) && (
            <span className="h-2 w-2 rounded-full bg-emerald-400" aria-hidden="true" />
          )}
          {roomId}
        </span>

        {remoteState?.kind === 'guitarpro' && (
          <button
            type="button"
            onClick={() => {
              const nextMuted = !tvMuted;
              setTvMuted(nextMuted);
              if (!nextMuted) {
                setAudioUnlocked(true);
                setSoundUnlockSignal((n) => n + 1);
              }
            }}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg cursor-pointer ${
              tvMuted
                ? 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
            title={tvMuted ? 'Activer le son TV' : 'Couper le son TV'}
            aria-label={tvMuted ? 'Activer le son TV' : 'Couper le son TV'}
          >
            {tvMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
        )}

        {remoteState && (
          <button
            type="button"
            onClick={() => sendCommand('togglePlay')}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            title={remoteState.isPlaying ? 'Pause' : 'Lecture'}
            aria-label={remoteState.isPlaying ? 'Pause' : 'Lecture'}
          >
            {remoteState.isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
          </button>
        )}

        <button
          type="button"
          onClick={toggleFullscreen}
          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
        >
          {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          <span>{isFullscreen ? 'Quitter' : 'Plein écran'}</span>
        </button>
      </div>
    </div>
  );
};
