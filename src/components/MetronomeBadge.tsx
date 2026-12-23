import React, { useEffect, useRef, useState } from 'react';

interface MetronomeBadgeProps {
  bpm: number;
  isPlaying: boolean;
  soundEnabled: boolean;
  beatsPerBar?: number;
}

export const MetronomeBadge: React.FC<MetronomeBadgeProps> = ({
  bpm,
  isPlaying,
  soundEnabled,
  beatsPerBar = 4,
}) => {
  const [beat, setBeat] = useState(0);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const playClick = (accent: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtxRef.current) audioCtxRef.current = new AudioCtx();
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = accent ? 1040 : 720;
      gain.gain.setValueAtTime(accent ? 0.14 : 0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.05);
    } catch {
      // Ignore Web Audio blocks cleanly
    }
  };

  useEffect(() => {
    if (!isPlaying) {
      setBeat(0);
      return;
    }
    const clampedBpm = Math.max(40, Math.min(220, bpm || 96));
    const intervalMs = Math.round(60000 / clampedBpm);
    let currentBeat = 1;
    setBeat(1);
    if (soundEnabled) playClick(true);

    const timer = window.setInterval(() => {
      currentBeat = (currentBeat % beatsPerBar) + 1;
      setBeat(currentBeat);
      if (soundEnabled) playClick(currentBeat === 1);
    }, intervalMs);

    return () => window.clearInterval(timer);
  }, [bpm, isPlaying, soundEnabled, beatsPerBar]);

  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-[#2C303B] bg-[#121419] px-2.5 py-1.5">
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {Array.from({ length: beatsPerBar }).map((_, idx) => {
          const active = beat === idx + 1;
          const isDownbeat = idx === 0;
          return (
            <span
              key={idx}
              className={`h-2.5 w-2.5 rounded-full transition-transform duration-75 ${
                active
                  ? isDownbeat
                    ? 'scale-125 bg-amber-400'
                    : 'scale-115 bg-white'
                  : 'bg-[#2C303B]'
              }`}
            />
          );
        })}
      </div>
      <span className="font-mono text-xs text-[#D4D4D8] tabular-nums">{bpm} BPM</span>
    </div>
  );
};
