import React, { useEffect, useRef, useState } from 'react';
import { Music, Trash2, Upload, Volume2, VolumeX } from 'lucide-react';
import { deleteAudioTrack, loadAudioTrack, saveAudioTrack } from '../utils/audioStore';

interface AudioTrackBarProps {
  docId: string;
  audioName?: string;
  isPlaying: boolean;
  resetSignal: number;
  onAttachAudioName: (name: string | undefined) => void;
}

function formatTime(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const AudioTrackBar: React.FC<AudioTrackBarProps> = ({
  docId,
  audioName,
  isPlaying,
  resetSignal,
  onAttachAudioName,
}) => {
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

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

  // Sync play/pause with teleprompter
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
        <div className="flex w-full flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-[#A1A1AA]">
            <Music className="h-4 w-4 text-[#71717A]" />
            <span>Aucune piste audio attachée à ce morceau</span>
          </div>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#343946] bg-[#1C1F26] px-3 py-1.5 font-medium text-[#F4F4F5] hover:bg-[#262A34] transition-colors cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5 text-amber-400" />
            <span>Attacher un MP3 / WAV</span>
          </button>
        </div>
      )}
    </div>
  );
};
