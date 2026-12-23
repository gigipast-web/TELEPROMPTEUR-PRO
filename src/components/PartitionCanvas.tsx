import React, { useCallback, useEffect, useRef } from 'react';
import { FileMusic } from 'lucide-react';
import { PartitionPage, PromptSettings } from '../types';
import { CountdownOverlay } from './CountdownOverlay';

interface PartitionCanvasProps {
  title: string;
  pages: PartitionPage[];
  isPlaying: boolean;
  scrollProgress: number;
  activePageIndex: number;
  settings: PromptSettings;
  countdownValue?: number | null;
  onCancelCountdown?: () => void;
  isTVView?: boolean;
  onScrollChange?: (progress: number, pageIndex: number) => void;
  onReachEnd?: () => void;
  className?: string;
}

export const PartitionCanvas: React.FC<PartitionCanvasProps> = ({
  title,
  pages,
  isPlaying,
  scrollProgress,
  activePageIndex,
  settings,
  countdownValue = null,
  onCancelCountdown,
  isTVView = false,
  onScrollChange,
  onReachEnd,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const pageRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const isProgrammaticScrollRef = useRef(false);
  const scrollPosRef = useRef(0);
  const lastEmitRef = useRef(0);

  const onScrollChangeRef = useRef(onScrollChange);
  onScrollChangeRef.current = onScrollChange;
  const onReachEndRef = useRef(onReachEnd);
  onReachEndRef.current = onReachEnd;

  const detectCurrentPage = useCallback((container: HTMLDivElement): number => {
    const markerY = container.scrollTop + container.clientHeight * 0.35;
    let current = 0;
    for (const [idx, el] of pageRefs.current.entries()) {
      if (el.offsetTop <= markerY) {
        current = Math.max(current, idx);
      }
    }
    return current;
  }, []);

  // Apply external scrollProgress sync (e.g. from remote controller or reset)
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    if (maxScroll <= 0) return;

    const desiredTop = scrollProgress * maxScroll;
    if (Math.abs(container.scrollTop - desiredTop) > 18) {
      isProgrammaticScrollRef.current = true;
      container.scrollTop = desiredTop;
      scrollPosRef.current = desiredTop;
      window.requestAnimationFrame(() => {
        isProgrammaticScrollRef.current = false;
      });
    }
  }, [scrollProgress, pages.length, settings.partitionZoom]);

  // Smooth auto-scroll animation loop
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isPlaying || pages.length === 0) return;

    scrollPosRef.current = container.scrollTop;
    let rafId = 0;
    let lastTime = performance.now();

    const step = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      if (maxScroll > 0) {
        scrollPosRef.current = Math.min(maxScroll, scrollPosRef.current + settings.speed * dt);
        isProgrammaticScrollRef.current = true;
        container.scrollTop = scrollPosRef.current;

        const progress = scrollPosRef.current / maxScroll;
        if (now - lastEmitRef.current > 90) {
          lastEmitRef.current = now;
          const pageIdx = detectCurrentPage(container);
          onScrollChangeRef.current?.(progress, pageIdx);
        }

        if (scrollPosRef.current >= maxScroll - 1) {
          onScrollChangeRef.current?.(1, Math.max(0, pages.length - 1));
          onReachEndRef.current?.();
          return;
        }
      }

      rafId = window.requestAnimationFrame(step);
    };

    rafId = window.requestAnimationFrame(step);
    return () => {
      window.cancelAnimationFrame(rafId);
      isProgrammaticScrollRef.current = false;
    };
  }, [isPlaying, settings.speed, pages.length, detectCurrentPage]);

  const handleManualScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container || isProgrammaticScrollRef.current) return;

    scrollPosRef.current = container.scrollTop;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const progress = maxScroll > 0 ? Math.max(0, Math.min(1, container.scrollTop / maxScroll)) : 0;

    const now = performance.now();
    if (now - lastEmitRef.current > 60) {
      lastEmitRef.current = now;
      const pageIdx = detectCurrentPage(container);
      onScrollChangeRef.current?.(progress, pageIdx);
    }
  }, [detectCurrentPage]);

  const jumpToPage = useCallback(
    (pageIndex: number) => {
      const container = containerRef.current;
      const el = pageRefs.current.get(pageIndex);
      if (!container || !el) return;
      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const targetTop = Math.min(maxScroll, Math.max(0, el.offsetTop - 16));
      isProgrammaticScrollRef.current = true;
      container.scrollTo({ top: targetTop, behavior: 'smooth' });
      scrollPosRef.current = targetTop;
      const progress = maxScroll > 0 ? targetTop / maxScroll : 0;
      onScrollChangeRef.current?.(progress, pageIndex);
      window.setTimeout(() => {
        isProgrammaticScrollRef.current = false;
      }, 380);
    },
    []
  );

  const flipTransform = [
    settings.flipHorizontal ? 'scaleX(-1)' : '',
    settings.flipVertical ? 'scaleY(-1)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const stageBg = settings.partitionInvert ? '#0A0B0E' : '#181A20';

  if (pages.length === 0) {
    return (
      <div
        className={`relative flex h-full w-full flex-col items-center justify-center bg-[#0E0F12] px-6 text-center text-[#A1A1AA] ${className}`}
      >
        <FileMusic className="h-10 w-10 text-amber-400" />
        <p className="mt-3 text-sm font-medium text-white">Chargement de la partition…</p>
        <p className="mt-1 text-xs">
          Si aucune page n’apparaît, réimportez le fichier PDF ou les images.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative h-full w-full overflow-hidden select-none ${className}`}
      style={{ backgroundColor: stageBg }}
    >
      {/* Top progress bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 h-1 bg-white/10">
        <div
          className="h-full transition-all duration-150"
          style={{
            width: `${Math.round(Math.max(0, Math.min(1, scrollProgress)) * 100)}%`,
            backgroundColor: settings.highlightColor,
          }}
        />
      </div>

      {/* Optional reading guide line */}
      {settings.showGuide && (
        <div
          className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
          style={{ top: `${settings.guidePosition}%` }}
        >
          <div
            className="h-0 w-0 border-y-[6px] border-y-transparent border-l-[9px] opacity-85"
            style={{ borderLeftColor: settings.highlightColor }}
          />
          <div
            className="h-px flex-1 opacity-30"
            style={{ backgroundColor: settings.highlightColor }}
          />
          <div
            className="h-0 w-0 border-y-[6px] border-y-transparent border-r-[9px] opacity-85"
            style={{ borderRightColor: settings.highlightColor }}
          />
        </div>
      )}

      {/* Quick page badge / jumper (non-TV or hover) */}
      {!isTVView && pages.length > 1 && (
        <div className="absolute right-3 top-3 z-20 flex items-center gap-1 rounded-lg border border-white/15 bg-black/75 px-2 py-1 backdrop-blur-md">
          {pages.slice(0, 12).map((p) => (
            <button
              key={`jump-${p.index}`}
              type="button"
              onClick={() => jumpToPage(p.index)}
              className={`h-6 min-w-[24px] rounded px-1.5 font-mono text-[11px] font-medium transition-colors cursor-pointer ${
                p.index === activePageIndex
                  ? 'bg-amber-500 text-[#0E0F12]'
                  : 'text-zinc-300 hover:bg-white/15 hover:text-white'
              }`}
              title={`Aller à la page ${p.index + 1}`}
            >
              {p.index + 1}
            </button>
          ))}
          {pages.length > 12 && (
            <span className="px-1 font-mono text-[11px] text-zinc-400">
              /{pages.length}
            </span>
          )}
        </div>
      )}

      {/* Scrollable score viewport */}
      <div
        ref={containerRef}
        onScroll={handleManualScroll}
        className="absolute inset-0 overflow-y-auto no-scrollbar scroll-auto"
        style={{
          transform: flipTransform || undefined,
          transformOrigin: 'center center',
        }}
      >
        <div
          className="mx-auto flex flex-col items-center px-4 py-6"
          style={{
            gap: `${settings.partitionPageGap}px`,
            paddingBottom: '48vh',
          }}
        >
          {pages.map((page) => (
            <div
              key={`page-${page.index}`}
              ref={(node) => {
                if (node) pageRefs.current.set(page.index, node);
                else pageRefs.current.delete(page.index);
              }}
              className="relative overflow-hidden rounded-lg shadow-xl transition-[width] duration-150"
              style={{
                width: `${Math.max(40, Math.min(140, settings.partitionZoom))}%`,
                maxWidth: '100%',
                backgroundColor: settings.partitionInvert ? '#000000' : '#FFFFFF',
              }}
            >
              <img
                src={page.dataUrl}
                alt={`${title} — Page ${page.index + 1}`}
                draggable={false}
                className="block h-auto w-full select-none"
                style={{
                  filter: settings.partitionInvert
                    ? 'invert(1) hue-rotate(180deg) contrast(1.08)'
                    : 'none',
                }}
              />
            </div>
          ))}
        </div>
      </div>

      <CountdownOverlay value={countdownValue} onCancel={onCancelCountdown} />
    </div>
  );
};
