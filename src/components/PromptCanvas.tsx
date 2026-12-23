import React, { useCallback, useEffect, useMemo, useRef } from 'react';
import { PromptSettings, ScriptFont } from '../types';
import { parseScriptLines } from '../utils/scriptParser';
import { parseChordProLine } from '../utils/chordPro';
import { CountdownOverlay } from './CountdownOverlay';

interface PromptCanvasProps {
  title: string;
  content: string;
  isPlaying: boolean;
  scrollProgress: number;
  activeLineIndex: number;
  settings: PromptSettings;
  transpose?: number;
  countdownValue?: number | null;
  onCancelCountdown?: () => void;
  isTVView?: boolean;
  onScrollChange?: (progress: number, activeLineIndex: number) => void;
  onLineClick?: (lineIndex: number) => void;
  onReachEnd?: () => void;
  className?: string;
}

const FONT_CSS_MAP: Record<ScriptFont, string> = {
  sans: '"DM Sans", system-ui, sans-serif',
  display: '"Plus Jakarta Sans", system-ui, sans-serif',
  mono: '"JetBrains Mono", ui-monospace, monospace',
};

export const PromptCanvas: React.FC<PromptCanvasProps> = ({
  title,
  content,
  isPlaying,
  scrollProgress,
  activeLineIndex,
  settings,
  transpose = 0,
  countdownValue = null,
  onCancelCountdown,
  isTVView = false,
  onScrollChange,
  onLineClick,
  onReachEnd,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const lineRefs = useRef<Map<number, HTMLDivElement>>(new Map());
  const isProgrammaticScrollRef = useRef(false);
  const scrollPosRef = useRef(0);
  const lastEmitRef = useRef(0);
  const lastKaraokeTickRef = useRef(0);
  const currentActiveLineRef = useRef(activeLineIndex);
  currentActiveLineRef.current = activeLineIndex;

  const lines = useMemo(() => parseScriptLines(content), [content]);
  const readableIndices = useMemo(
    () => lines.filter((l) => !l.isEmpty && !l.isSection).map((l) => l.index),
    [lines]
  );

  // Detect active line closest to reading guide
  const detectActiveLineFromScroll = useCallback(
    (container: HTMLDivElement): number => {
      const guideOffset = container.clientHeight * (settings.guidePosition / 100);
      const targetY = container.scrollTop + guideOffset;

      let bestIndex = readableIndices[0] ?? 0;
      let bestDist = Infinity;

      for (const idx of readableIndices) {
        const el = lineRefs.current.get(idx);
        if (!el) continue;
        const centerY = el.offsetTop + el.offsetHeight / 2;
        const dist = Math.abs(centerY - targetY);
        if (dist < bestDist) {
          bestDist = dist;
          bestIndex = idx;
        }
      }
      return bestIndex;
    },
    [readableIndices, settings.guidePosition]
  );

  const onScrollChangeRef = useRef(onScrollChange);
  onScrollChangeRef.current = onScrollChange;
  const onReachEndRef = useRef(onReachEnd);
  onReachEndRef.current = onReachEnd;
  const detectActiveLineRef = useRef(detectActiveLineFromScroll);
  detectActiveLineRef.current = detectActiveLineFromScroll;
  const readableIndicesRef = useRef(readableIndices);
  readableIndicesRef.current = readableIndices;

  // Apply external scrollProgress changes when not actively scrolled by user
  useEffect(() => {
    const container = containerRef.current;
    if (!container || settings.mode === 'karaoke') return;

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
  }, [scrollProgress, settings.mode]);

  // Smooth auto-scroll animation loop for classic teleprompter mode
  useEffect(() => {
    const container = containerRef.current;
    if (!container || !isPlaying || settings.mode !== 'teleprompter') return;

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
          const activeIdx = detectActiveLineRef.current(container);
          onScrollChangeRef.current?.(progress, activeIdx);
        }

        if (scrollPosRef.current >= maxScroll - 1) {
          const list = readableIndicesRef.current;
          onScrollChangeRef.current?.(1, list[list.length - 1] ?? 0);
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
  }, [isPlaying, settings.mode, settings.speed]);

  // Smooth auto-advance line timer for karaoke mode
  useEffect(() => {
    if (!isPlaying || settings.mode !== 'karaoke' || readableIndicesRef.current.length === 0) return;

    const container = containerRef.current;
    if (settings.karaokeAutoLines) {
      lastKaraokeTickRef.current = performance.now();
      const interval = window.setInterval(() => {
        const list = readableIndicesRef.current;
        const currentPos = list.indexOf(currentActiveLineRef.current);
        const nextPos = currentPos === -1 ? 0 : currentPos + 1;
        if (nextPos >= list.length) {
          onReachEndRef.current?.();
          return;
        }
        const nextLineIdx = list[nextPos];
        const progress = list.length > 1 ? nextPos / (list.length - 1) : 1;
        onScrollChangeRef.current?.(progress, nextLineIdx);
      }, Math.max(800, settings.karaokeTempo * 1000));

      return () => window.clearInterval(interval);
    }

    // Continuous smooth scroll mode in karaoke too (highlights line crossing center guide)
    if (!container) return;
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
          const activeIdx = detectActiveLineRef.current(container);
          onScrollChangeRef.current?.(progress, activeIdx);
        }
        if (scrollPosRef.current >= maxScroll - 1) {
          const list = readableIndicesRef.current;
          onScrollChangeRef.current?.(1, list[list.length - 1] ?? 0);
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
  }, [
    isPlaying,
    settings.mode,
    settings.karaokeAutoLines,
    settings.karaokeTempo,
    settings.speed,
  ]);

  // Center the active line smoothly in Karaoke line-by-line mode
  useEffect(() => {
    if (settings.mode !== 'karaoke') return;
    if (isPlaying && !settings.karaokeAutoLines) return;
    const container = containerRef.current;
    const el = lineRefs.current.get(activeLineIndex);
    if (!container || !el) return;

    const targetTop = el.offsetTop - container.clientHeight * 0.42 + el.offsetHeight / 2;
    isProgrammaticScrollRef.current = true;
    container.scrollTo({
      top: Math.max(0, targetTop),
      behavior: 'smooth',
    });
    const timer = window.setTimeout(() => {
      isProgrammaticScrollRef.current = false;
    }, 350);
    return () => window.clearTimeout(timer);
  }, [activeLineIndex, settings.mode, isPlaying, settings.karaokeAutoLines]);

  const handleManualScroll = useCallback(() => {
    const container = containerRef.current;
    if (!container || isProgrammaticScrollRef.current) return;

    scrollPosRef.current = container.scrollTop;
    const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
    const progress = maxScroll > 0 ? Math.max(0, Math.min(1, container.scrollTop / maxScroll)) : 0;

    const now = performance.now();
    if (now - lastEmitRef.current > 60) {
      lastEmitRef.current = now;
      const activeIdx = detectActiveLineFromScroll(container);
      onScrollChange?.(progress, activeIdx);
    }
  }, [detectActiveLineFromScroll, onScrollChange]);

  const flipTransform = [
    settings.flipHorizontal ? 'scaleX(-1)' : '',
    settings.flipVertical ? 'scaleY(-1)' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const effectiveFontSize = isTVView
    ? Math.round(settings.fontSize * (settings.mode === 'karaoke' ? 1.28 : 1.15))
    : Math.round(settings.fontSize * (settings.mode === 'karaoke' ? 0.92 : 0.8));

  const karaokePos = readableIndices.indexOf(activeLineIndex);
  const progressFraction =
    settings.mode === 'karaoke' && settings.karaokeAutoLines && readableIndices.length > 1 && karaokePos >= 0
      ? karaokePos / (readableIndices.length - 1)
      : scrollProgress;

  return (
    <div
      className={`relative w-full h-full overflow-hidden select-none ${className}`}
      style={{
        backgroundColor: settings.bgColor,
        color: settings.textColor,
      }}
    >
      {/* Top progress cue bar */}
      <div className="pointer-events-none absolute top-0 left-0 right-0 z-20 h-1 bg-white/10">
        <div
          className="h-full transition-all duration-150"
          style={{
            width: `${Math.round(Math.max(0, Math.min(1, progressFraction)) * 100)}%`,
            backgroundColor: settings.highlightColor,
          }}
        />
      </div>

      {/* Subtle reading guide indicator (Classic Teleprompter mode) */}
      {settings.showGuide && settings.mode === 'teleprompter' && (
        <div
          className="pointer-events-none absolute left-0 right-0 z-20 flex items-center"
          style={{ top: `${settings.guidePosition}%` }}
        >
          <div
            className="w-0 h-0 border-y-[7px] border-y-transparent border-l-[10px] opacity-90"
            style={{ borderLeftColor: settings.highlightColor }}
          />
          <div
            className="flex-1 h-px opacity-25"
            style={{ backgroundColor: settings.highlightColor }}
          />
          <div
            className="w-0 h-0 border-y-[7px] border-y-transparent border-r-[10px] opacity-90"
            style={{ borderRightColor: settings.highlightColor }}
          />
        </div>
      )}

      {/* Subtle edge gradient fades for smooth TV readability */}
      <div
        className="pointer-events-none absolute top-0 left-0 right-0 z-10 h-16"
        style={{
          background: `linear-gradient(to bottom, ${settings.bgColor}, transparent)`,
        }}
      />
      <div
        className="pointer-events-none absolute bottom-0 left-0 right-0 z-10 h-20"
        style={{
          background: `linear-gradient(to top, ${settings.bgColor}, transparent)`,
        }}
      />

      {/* Scrollable mirrored viewport */}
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
          className="mx-auto transition-[padding] duration-150"
          style={{
            paddingLeft: `${settings.marginX}%`,
            paddingRight: `${settings.marginX}%`,
            paddingTop: settings.mode === 'karaoke' ? '40vh' : `${settings.guidePosition}%`,
            paddingBottom: '62vh',
            fontFamily: FONT_CSS_MAP[settings.fontFamily],
            textAlign: settings.mode === 'karaoke' ? 'center' : settings.textAlign,
          }}
        >
          {title && (
            <div
              className="mb-8 opacity-45 font-medium tracking-wide"
              style={{
                fontSize: `${Math.max(15, Math.round(effectiveFontSize * 0.34))}px`,
              }}
            >
              {title}
            </div>
          )}

          {lines.map((line) => {
            if (line.isEmpty) {
              return (
                <div
                  key={`line-${line.index}`}
                  style={{ height: `${Math.round(effectiveFontSize * 0.65)}px` }}
                />
              );
            }

            if (line.isSection) {
              return (
                <div
                  key={`line-${line.index}`}
                  className="mt-8 mb-3 font-semibold uppercase tracking-widest opacity-80"
                  style={{
                    fontSize: `${Math.max(13, Math.round(effectiveFontSize * 0.3))}px`,
                    color: settings.highlightColor,
                  }}
                >
                  {line.text}
                </div>
              );
            }

            const isActive = line.index === activeLineIndex;
            const currentPos = readableIndices.indexOf(activeLineIndex);
            const linePos = readableIndices.indexOf(line.index);
            const isPast = currentPos !== -1 && linePos !== -1 && linePos < currentPos;

            let opacity = 1;
            if (settings.mode === 'karaoke') {
              if (isActive) opacity = 1;
              else if (Math.abs(linePos - currentPos) === 1) opacity = settings.dimInactiveLines ? 0.56 : 0.9;
              else if (isPast) opacity = settings.dimInactiveLines ? 0.24 : 0.6;
              else opacity = settings.dimInactiveLines ? 0.34 : 0.72;
            } else if (settings.highlightActiveLine && !isActive && settings.dimInactiveLines) {
              opacity = 0.62;
            }

            const shouldHighlight =
              (settings.mode === 'karaoke' && isActive) ||
              (settings.mode === 'teleprompter' && settings.highlightActiveLine && isActive);

            const parsedChordLine = parseChordProLine(line.text, transpose);

            return (
              <div
                key={`line-${line.index}`}
                ref={(node) => {
                  if (node) lineRefs.current.set(line.index, node);
                  else lineRefs.current.delete(line.index);
                }}
                onClick={() => onLineClick?.(line.index)}
                className={`rounded-xl px-4 py-1.5 transition-all duration-200 cursor-pointer ${
                  settings.mode === 'karaoke' && isActive ? 'font-bold scale-[1.03]' : 'font-semibold'
                }`}
                style={{
                  fontSize: `${effectiveFontSize}px`,
                  lineHeight: parsedChordLine.hasChords && settings.showChords
                    ? Math.max(1.3, settings.lineHeight * 0.92)
                    : settings.lineHeight,
                  opacity,
                  color:
                    settings.mode === 'karaoke' && isActive
                      ? settings.highlightColor
                      : settings.textColor,
                  backgroundColor: shouldHighlight
                    ? `${settings.highlightColor}${settings.mode === 'karaoke' ? '14' : '18'}`
                    : 'transparent',
                }}
              >
                {parsedChordLine.hasChords ? (
                  settings.showChords ? (
                    <span className="inline-flex flex-wrap items-end justify-center gap-x-0.5">
                      {parsedChordLine.segments.map((seg, idx) => (
                        <span
                          key={idx}
                          className="inline-flex flex-col items-start whitespace-pre"
                        >
                          <span
                            className="font-mono font-bold leading-none mb-1 min-h-[1em]"
                            style={{
                              fontSize: `${Math.max(14, Math.round(effectiveFontSize * 0.46))}px`,
                              color: settings.highlightColor,
                            }}
                          >
                            {seg.chord || '\u00A0'}
                          </span>
                          <span>{seg.lyric || (seg.chord ? '\u00A0' : '')}</span>
                        </span>
                      ))}
                    </span>
                  ) : (
                    parsedChordLine.segments.map((s) => s.lyric).join('')
                  )
                ) : (
                  line.text
                )}
              </div>
            );
          })}
        </div>
      </div>

      <CountdownOverlay value={countdownValue} onCancel={onCancelCountdown} />
    </div>
  );
};
