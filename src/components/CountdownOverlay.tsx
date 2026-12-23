import React from 'react';

interface CountdownOverlayProps {
  value: number | null;
  onCancel?: () => void;
}

export const CountdownOverlay: React.FC<CountdownOverlayProps> = ({ value, onCancel }) => {
  if (value === null || value <= 0) return null;

  return (
    <div
      onClick={onCancel}
      className="pointer-events-auto absolute inset-0 z-30 flex flex-col items-center justify-center bg-black/60 backdrop-blur-xs select-none"
      role="status"
      aria-live="assertive"
    >
      <div className="flex h-36 w-36 items-center justify-center rounded-full border-2 border-amber-500/70 bg-[#0E0F12]/90 shadow-2xl">
        <span className="font-mono text-7xl font-bold text-amber-400 tabular-nums">
          {value}
        </span>
      </div>
      <p className="mt-4 text-sm font-medium text-zinc-200">
        Départ dans {value} s{onCancel ? ' · Espace pour annuler' : ''}
      </p>
    </div>
  );
};
