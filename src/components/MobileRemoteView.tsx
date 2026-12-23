import React, { useCallback, useEffect, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Contrast,
  FastForward,
  Pause,
  Play,
  Rewind,
  RotateCcw,
  SkipBack,
  SkipForward,
  Smartphone,
  Wifi,
} from 'lucide-react';
import { BroadcastState } from '../types';
import { useBroadcastSync } from '../hooks/useBroadcastSync';

export const MobileRemoteView: React.FC = () => {
  const params = new URLSearchParams(window.location.search);
  const initialRoom = (params.get('room') || '').toUpperCase().trim();

  const [roomId, setRoomId] = useState(initialRoom);
  const [roomInput, setRoomInput] = useState(initialRoom || 'TV-');
  const [state, setState] = useState<BroadcastState | null>(null);

  const handleRemoteState = useCallback((next: BroadcastState) => {
    setState(next);
  }, []);

  const handleRemotePatch = useCallback((patch: Partial<BroadcastState>) => {
    setState((prev) =>
      prev
        ? {
            ...prev,
            ...patch,
            settings: patch.settings ? { ...prev.settings, ...patch.settings } : prev.settings,
          }
        : prev
    );
  }, []);

  const { wsConnected, controllerCount, sendCommand, requestState } = useBroadcastSync({
    roomId,
    role: 'tv',
    onRemoteState: handleRemoteState,
    onRemotePatch: handleRemotePatch,
  });

  useEffect(() => {
    if (roomId && wsConnected) {
      requestState();
    }
  }, [roomId, wsConnected, requestState]);

  const handleJoin = (e: React.FormEvent) => {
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
      <div className="flex min-h-screen items-center justify-center bg-[#0E0F12] p-5 text-white">
        <form
          onSubmit={handleJoin}
          className="w-full max-w-sm space-y-5 rounded-xl border border-[#262932] bg-[#16181D] p-7 text-center"
        >
          <Smartphone className="mx-auto h-9 w-9 text-amber-400" />
          <div>
            <h1 className="text-xl font-bold">Télécommande mobile</h1>
            <p className="mt-1 text-sm text-[#A1A1AA]">
              Entrez le code affiché sur votre ordinateur pour piloter le téléprompteur à distance.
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
            className="w-full rounded-lg bg-amber-500 py-3.5 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 cursor-pointer"
          >
            Connecter la télécommande
          </button>
        </form>
      </div>
    );
  }

  const isPlaying = Boolean(state?.isPlaying);
  const isPartition = state?.kind === 'partition';
  const isGuitarPro = state?.kind === 'guitarpro';
  const isScore = isPartition || isGuitarPro;
  const mode = state?.settings?.mode || 'teleprompter';

  return (
    <div className="flex min-h-screen flex-col justify-between bg-[#0E0F12] p-5 text-white">
      {/* Header status */}
      <div className="flex items-center justify-between">
        <div>
          <p className="flex items-center gap-2 text-xs text-[#A1A1AA]">
            <Wifi className="h-3.5 w-3.5 text-amber-400" />
            <span className="font-mono text-[#E4E4E7]">{roomId}</span>
            {controllerCount > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-emerald-400">Connecté</span>
              </>
            )}
          </p>
          <h1 className="mt-1 truncate text-lg font-bold max-w-[260px]">
            {state?.title || 'En attente du PC…'}
          </h1>
          {state?.setlistPosition && (
            <p className="text-xs text-[#A1A1AA]">Setlist · {state.setlistPosition}</p>
          )}
        </div>

        <button
          type="button"
          onClick={() => sendCommand('reset')}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-[#2C303B] bg-[#16181D] text-[#E4E4E7] active:scale-95 cursor-pointer"
          aria-label="Revenir au début"
        >
          <RotateCcw className="h-5 w-5" />
        </button>
      </div>

      {/* Main huge Play/Pause thumb button */}
      <div className="my-6 flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={() => sendCommand('togglePlay')}
          className={`flex h-40 w-40 flex-col items-center justify-center gap-2 rounded-full text-base font-bold shadow-2xl transition-transform active:scale-95 cursor-pointer ${
            isPlaying
              ? 'bg-[#F4F4F5] text-[#0E0F12]'
              : 'bg-amber-500 text-[#0E0F12]'
          }`}
        >
          {isPlaying ? (
            <>
              <Pause className="h-12 w-12 fill-current" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-12 w-12 fill-current translate-x-0.5" />
              <span>Lecture</span>
            </>
          )}
        </button>

        {/* Speed readout */}
        <div className="grid w-full max-w-sm grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => sendCommand('speedDelta', -10)}
            className="flex h-14 items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-sm font-semibold active:scale-95 cursor-pointer"
          >
            <Rewind className="h-4 w-4 text-amber-400" />
            <span>Moins vite</span>
          </button>
          <button
            type="button"
            onClick={() => sendCommand('speedDelta', 10)}
            className="flex h-14 items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-sm font-semibold active:scale-95 cursor-pointer"
          >
            <span>Plus vite</span>
            <FastForward className="h-4 w-4 text-amber-400" />
          </button>
        </div>

        {/* Line / Page / Track step */}
        <div className="grid w-full max-w-sm grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => sendCommand('stepLine', -1)}
            className="flex h-14 items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-sm font-medium active:scale-95 cursor-pointer"
          >
            <ChevronUp className="h-5 w-5" />
            <span>{isGuitarPro ? 'Piste préc.' : isPartition ? 'Page préc.' : 'Ligne préc.'}</span>
          </button>
          <button
            type="button"
            onClick={() => sendCommand('stepLine', 1)}
            className="flex h-14 items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-sm font-medium active:scale-95 cursor-pointer"
          >
            <ChevronDown className="h-5 w-5" />
            <span>{isGuitarPro ? 'Piste suiv.' : isPartition ? 'Page suiv.' : 'Ligne suiv.'}</span>
          </button>
        </div>
      </div>

      {/* Bottom controls: Setlist prev/next & mode toggle */}
      <div className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => sendCommand('prevDoc')}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-xs font-medium text-[#E4E4E7] active:scale-95 cursor-pointer"
          >
            <SkipBack className="h-4 w-4" />
            <span>Morceau préc.</span>
          </button>
          <button
            type="button"
            onClick={() => sendCommand('nextDoc')}
            className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-xs font-medium text-[#E4E4E7] active:scale-95 cursor-pointer"
          >
            <span>Morceau suiv.</span>
            <SkipForward className="h-4 w-4" />
          </button>
        </div>

        {isScore ? (
          <button
            type="button"
            onClick={() => sendCommand('toggleInvert')}
            className="flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[#2C303B] bg-[#16181D] text-xs font-medium text-[#E4E4E7] active:scale-95 cursor-pointer"
          >
            <Contrast className="h-4 w-4 text-amber-400" />
            <span>Basculer mode nuit / jour</span>
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#2C303B] bg-[#16181D] p-1">
            <button
              type="button"
              onClick={() => sendCommand('setMode', 'teleprompter')}
              className={`h-10 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'teleprompter' ? 'bg-[#262932] text-white' : 'text-[#A1A1AA]'
              }`}
            >
              Téléprompteur
            </button>
            <button
              type="button"
              onClick={() => sendCommand('setMode', 'karaoke')}
              className={`h-10 rounded-lg text-xs font-semibold cursor-pointer ${
                mode === 'karaoke' ? 'bg-amber-500/20 text-amber-300' : 'text-[#A1A1AA]'
              }`}
            >
              Karaoké
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
