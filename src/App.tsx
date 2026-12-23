import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Minimize2, Pause, Play, SlidersHorizontal, Tv, Upload, WifiOff } from 'lucide-react';
import {
  AppView,
  BroadcastState,
  DisplayMode,
  DocumentCategory,
  PromptDocument,
  PromptSettings,
} from './types';
import {
  generateRoomCode,
  loadActiveDocId,
  loadLibrary,
  loadRoomId,
  loadSettings,
  saveActiveDocId,
  saveLibrary,
  saveRoomId,
  saveSettings,
} from './utils/storage';
import { getReadableLineIndices, parseScriptLines } from './utils/scriptParser';
import { useBroadcastSync } from './hooks/useBroadcastSync';
import { PromptCanvas } from './components/PromptCanvas';
import { RemoteControlBar } from './components/RemoteControlBar';
import { SettingsDrawer } from './components/SettingsDrawer';
import { LibraryPanel } from './components/LibraryPanel';
import { EditorPanel } from './components/EditorPanel';
import { ImportModal } from './components/ImportModal';
import { CastTVModal } from './components/CastTVModal';
import { TVReceiverView } from './components/TVReceiverView';
import { PWAInstallButton } from './components/PWAInstallButton';

export default function App() {
  const isTVRoute =
    typeof window !== 'undefined' &&
    (window.location.pathname.startsWith('/tv') ||
      window.location.search.includes('view=tv'));

  if (isTVRoute) {
    return <TVReceiverView />;
  }

  return <StudioApp />;
}

function StudioApp() {
  const initialDocs = useMemo(() => loadLibrary(), []);
  const [documents, setDocuments] = useState<PromptDocument[]>(initialDocs);
  const [activeDocId, setActiveDocId] = useState<string>(() =>
    loadActiveDocId(initialDocs[0].id)
  );
  const [settings, setSettings] = useState<PromptSettings>(() => loadSettings());
  const [roomId, setRoomId] = useState<string>(() => loadRoomId());

  const [view, setView] = useState<AppView>('remote');
  const [showSettings, setShowSettings] = useState(true);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showCastModal, setShowCastModal] = useState(false);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) || documents[0],
    [documents, activeDocId]
  );

  const parsedLines = useMemo(
    () => parseScriptLines(activeDoc?.content || ''),
    [activeDoc?.content]
  );
  const readableIndices = useMemo(
    () => getReadableLineIndices(parsedLines),
    [parsedLines]
  );

  // Ensure activeLineIndex stays valid when changing document
  useEffect(() => {
    if (readableIndices.length > 0 && !readableIndices.includes(activeLineIndex)) {
      setActiveLineIndex(readableIndices[0]);
    }
  }, [readableIndices, activeLineIndex]);

  // Persist locally
  useEffect(() => {
    saveLibrary(documents);
  }, [documents]);

  useEffect(() => {
    if (activeDoc) saveActiveDocId(activeDoc.id);
  }, [activeDoc]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  useEffect(() => {
    saveRoomId(roomId);
  }, [roomId]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const broadcastState = useMemo<BroadcastState>(
    () => ({
      docId: activeDoc.id,
      title: activeDoc.title,
      author: activeDoc.author,
      category: activeDoc.category,
      content: activeDoc.content,
      isPlaying,
      scrollProgress,
      activeLineIndex,
      settings,
      updatedAt: Date.now(),
    }),
    [activeDoc, isPlaying, scrollProgress, activeLineIndex, settings]
  );

  const handleRemoteCommand = useCallback(
    (command: string, payload?: unknown) => {
      if (command === 'togglePlay') {
        setIsPlaying((p) => !p);
      } else if (command === 'jumpLine' && typeof payload === 'number') {
        setActiveLineIndex(payload);
        const pos = readableIndices.indexOf(payload);
        if (pos >= 0 && readableIndices.length > 1) {
          setScrollProgress(pos / (readableIndices.length - 1));
        }
      }
    },
    [readableIndices]
  );

  const {
    wsConnected,
    tvCount,
    presentationConnected,
    canDirectCast,
    castError,
    sendState,
    sendScroll,
    startDirectCast,
    stopDirectCast,
  } = useBroadcastSync({
    roomId,
    role: 'controller',
    onRemoteCommand: handleRemoteCommand,
  });

  // Push full state whenever key document/settings/playback props change or a TV joins
  const lastBroadcastKeyRef = useRef('');
  useEffect(() => {
    const key = JSON.stringify({
      docId: broadcastState.docId,
      title: broadcastState.title,
      content: broadcastState.content,
      isPlaying: broadcastState.isPlaying,
      settings: broadcastState.settings,
      tvCount,
      presentationConnected,
      wsConnected,
    });
    if (key !== lastBroadcastKeyRef.current) {
      lastBroadcastKeyRef.current = key;
      sendState(broadcastState);
    }
  }, [broadcastState, sendState, tvCount, presentationConnected, wsConnected]);

  const handleScrollChange = useCallback(
    (progress: number, lineIdx: number) => {
      setScrollProgress(progress);
      setActiveLineIndex(lineIdx);
      sendScroll(progress, lineIdx);
    },
    [sendScroll]
  );

  const handleLineClick = useCallback(
    (lineIdx: number) => {
      setActiveLineIndex(lineIdx);
      const pos = readableIndices.indexOf(lineIdx);
      if (pos >= 0 && readableIndices.length > 1) {
        const progress = pos / (readableIndices.length - 1);
        setScrollProgress(progress);
        sendScroll(progress, lineIdx);
      } else {
        sendScroll(scrollProgress, lineIdx);
      }
    },
    [readableIndices, scrollProgress, sendScroll]
  );

  const updateSettings = useCallback((patch: Partial<PromptSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleTogglePlay = useCallback(() => setIsPlaying((p) => !p), []);
  const handleReachEnd = useCallback(() => setIsPlaying(false), []);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setScrollProgress(0);
    const first = readableIndices[0] ?? 0;
    setActiveLineIndex(first);
    sendScroll(0, first);
  }, [readableIndices, sendScroll]);

  const handleSpeedDelta = useCallback((delta: number) => {
    setSettings((prev) => ({
      ...prev,
      speed: Math.max(10, Math.min(200, prev.speed + delta)),
    }));
  }, []);

  const handleKaraokeTempoDelta = useCallback((delta: number) => {
    setSettings((prev) => ({
      ...prev,
      karaokeTempo: Math.max(1.2, Math.min(10, Number((prev.karaokeTempo + delta).toFixed(1)))),
    }));
  }, []);

  const handleFontSizeDelta = useCallback((delta: number) => {
    setSettings((prev) => ({
      ...prev,
      fontSize: Math.max(24, Math.min(96, prev.fontSize + delta)),
    }));
  }, []);

  const handleStepLine = useCallback(
    (step: -1 | 1) => {
      if (readableIndices.length === 0) return;
      const curPos = readableIndices.indexOf(activeLineIndex);
      const nextPos = Math.max(
        0,
        Math.min(readableIndices.length - 1, (curPos === -1 ? 0 : curPos) + step)
      );
      const nextIdx = readableIndices[nextPos];
      const nextProgress =
        readableIndices.length > 1 ? nextPos / (readableIndices.length - 1) : 0;
      setActiveLineIndex(nextIdx);
      setScrollProgress(nextProgress);
      sendScroll(nextProgress, nextIdx);
    },
    [readableIndices, activeLineIndex, sendScroll]
  );

  const handleToggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        const target = stageRef.current || document.documentElement;
        await target.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial
    }
  }, []);

  // Keyboard shortcuts for effortless live control
  useEffect(() => {
    const isTextEntryElement = (el: EventTarget | null): boolean => {
      if (!(el instanceof HTMLElement)) return false;
      if (el.isContentEditable) return true;
      const tag = el.tagName;
      if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
      if (tag === 'INPUT') {
        const type = (el as HTMLInputElement).type.toLowerCase();
        return !['range', 'checkbox', 'radio', 'button', 'color', 'submit', 'reset'].includes(type);
      }
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isTextEntryElement(e.target) || showImportModal || showCastModal) return;

      const isSpace = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
      if (isSpace) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
        // Avoid browser native button re-triggering Space on keyup
        if (document.activeElement instanceof HTMLButtonElement) {
          document.activeElement.blur();
        }
        handleTogglePlay();
        return;
      }

      if (e.key === '+' || e.key === '=') {
        e.preventDefault();
        handleSpeedDelta(8);
      } else if (e.key === '-') {
        e.preventDefault();
        handleSpeedDelta(-8);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (e.shiftKey) handleFontSizeDelta(4);
        else handleStepLine(-1);
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (e.shiftKey) handleFontSizeDelta(-4);
        else handleStepLine(1);
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key.toLowerCase() === 'h') {
        updateSettings({ flipHorizontal: !settings.flipHorizontal });
      } else if (e.key.toLowerCase() === 'v') {
        updateSettings({ flipVertical: !settings.flipVertical });
      } else if (e.key.toLowerCase() === 'r') {
        handleReset();
      } else if (e.key.toLowerCase() === 'm') {
        updateSettings({
          mode: settings.mode === 'teleprompter' ? 'karaoke' : 'teleprompter',
        });
      }
    };

    window.addEventListener('keydown', onKeyDown, { capture: true });
    return () => window.removeEventListener('keydown', onKeyDown, { capture: true });
  }, [
    showImportModal,
    showCastModal,
    handleTogglePlay,
    handleSpeedDelta,
    handleFontSizeDelta,
    handleStepLine,
    handleToggleFullscreen,
    updateSettings,
    handleReset,
    settings.flipHorizontal,
    settings.flipVertical,
    settings.mode,
  ]);

  const handleSelectDoc = (docId: string) => {
    setActiveDocId(docId);
    setIsPlaying(false);
    setScrollProgress(0);
    const doc = documents.find((d) => d.id === docId);
    if (doc) {
      const nextIndices = getReadableLineIndices(parseScriptLines(doc.content));
      setActiveLineIndex(nextIndices[0] ?? 0);
    }
    setView('remote');
  };

  const handleCreateNewDoc = () => {
    const created: PromptDocument = {
      id: `doc-${Date.now()}`,
      title: 'Nouveau texte',
      author: '',
      category: 'discours',
      content: '[Introduction]\nÉcrivez ou collez votre texte ici.',
      updatedAt: Date.now(),
    };
    setDocuments((prev) => [created, ...prev]);
    setActiveDocId(created.id);
    setIsPlaying(false);
    setScrollProgress(0);
    setView('editor');
  };

  const handleImportDoc = (payload: {
    title: string;
    author: string;
    category: DocumentCategory;
    content: string;
  }) => {
    const created: PromptDocument = {
      id: `doc-${Date.now()}`,
      ...payload,
      updatedAt: Date.now(),
    };
    setDocuments((prev) => [created, ...prev]);
    setActiveDocId(created.id);
    setIsPlaying(false);
    setScrollProgress(0);
    const nextIndices = getReadableLineIndices(parseScriptLines(created.content));
    setActiveLineIndex(nextIndices[0] ?? 0);
    setView('remote');
  };

  const handleUpdateActiveDoc = (patch: Partial<PromptDocument>) => {
    setDocuments((prev) =>
      prev.map((doc) => (doc.id === activeDoc.id ? { ...doc, ...patch } : doc))
    );
  };

  const handleDuplicateDoc = (docId: string) => {
    const source = documents.find((d) => d.id === docId);
    if (!source) return;
    const copy: PromptDocument = {
      ...source,
      id: `doc-${Date.now()}`,
      title: `${source.title} (copie)`,
      updatedAt: Date.now(),
    };
    setDocuments((prev) => [copy, ...prev]);
  };

  const handleDeleteDoc = (docId: string) => {
    if (documents.length <= 1) return;
    const next = documents.filter((d) => d.id !== docId);
    setDocuments(next);
    if (activeDocId === docId) {
      setActiveDocId(next[0].id);
      setIsPlaying(false);
      setScrollProgress(0);
    }
  };

  const handleRegenerateRoom = () => {
    setRoomId(generateRoomCode());
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0E0F12] text-[#F4F4F5]">
      {/* Strict 3-zone top navigation bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-8 border-b border-[#232630] bg-[#0E0F12]/95 px-5 backdrop-blur-md lg:px-7">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setView('remote')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          Téléprompteur Pro
        </button>

        {/* Zone 2: Concise single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium">
          {(
            [
              { id: 'remote', label: 'Télécommande' },
              { id: 'editor', label: 'Éditeur' },
              { id: 'library', label: 'Bibliothèque' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setView(item.id)}
              className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                view === item.id
                  ? 'text-white'
                  : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {item.label}
              {view === item.id && (
                <span className="absolute right-0 -bottom-[19px] left-0 h-0.5 bg-amber-500" />
              )}
            </button>
          ))}
        </nav>

        {/* Zone 3: Single primary action */}
        <button
          type="button"
          onClick={() => setShowCastModal(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Tv className="h-4 w-4" />
          <span>Diffuser sur TV</span>
        </button>
      </header>

      {/* Mobile navigation row */}
      <div className="flex md:hidden items-center justify-around border-b border-[#232630] bg-[#121419] px-2 py-1.5">
        {(
          [
            { id: 'remote', label: 'Télécommande' },
            { id: 'editor', label: 'Éditeur' },
            { id: 'library', label: 'Bibliothèque' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setView(item.id)}
            className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              view === item.id ? 'bg-[#262932] text-white' : 'text-[#A1A1AA]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Main studio workspace */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-5 px-4 py-5 lg:px-7">
        {/* Contextual studio sub-toolbar (not inside top header) */}
        {view !== 'library' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#A1A1AA]">
                <span>
                  {activeDoc.category === 'chanson'
                    ? 'Chanson'
                    : activeDoc.category === 'discours'
                      ? 'Discours'
                      : 'Animation'}
                </span>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#D4D4D8]">{roomId}</span>
                {(tvCount > 0 || presentationConnected) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {tvCount + (presentationConnected ? 1 : 0)} TV connectée
                      {tvCount + (presentationConnected ? 1 : 0) > 1 ? 's' : ''}
                    </span>
                  </>
                )}
              </div>
              <h1 className="truncate text-lg font-bold tracking-tight text-white">
                {activeDoc.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-[#2C303B] bg-[#16181D] px-3 py-2 text-xs font-medium text-[#E4E4E7] hover:bg-[#1C1F26] hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-amber-400" />
                <span>Importer</span>
              </button>

              <PWAInstallButton compact />

              {view === 'remote' && (
                <button
                  type="button"
                  onClick={() => setShowSettings((s) => !s)}
                  className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    showSettings
                      ? 'border-amber-500/50 bg-amber-500/10 text-amber-300'
                      : 'border-[#2C303B] bg-[#16181D] text-[#E4E4E7] hover:bg-[#1C1F26]'
                  }`}
                >
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Réglages</span>
                </button>
              )}
            </div>
          </div>
        )}

        {/* Remote / Stage Preview View */}
        {view === 'remote' && (
          <div className="flex flex-1 flex-col gap-4">
            <div
              className={`grid flex-1 gap-5 ${
                showSettings ? 'lg:grid-cols-[1fr_310px]' : 'grid-cols-1'
              }`}
            >
              {/* Stage Preview Viewport */}
              <div
                ref={stageRef}
                className={`relative flex flex-col overflow-hidden rounded-xl border border-[#262932] bg-black ${
                  isFullscreen
                    ? 'h-screen w-screen rounded-none border-0'
                    : 'h-[58vh] min-h-[400px] max-h-[640px]'
                }`}
              >
                <PromptCanvas
                  title={activeDoc.title}
                  content={activeDoc.content}
                  isPlaying={isPlaying}
                  scrollProgress={scrollProgress}
                  activeLineIndex={activeLineIndex}
                  settings={settings}
                  isTVView={isFullscreen}
                  onScrollChange={handleScrollChange}
                  onLineClick={handleLineClick}
                  onReachEnd={handleReachEnd}
                  className="h-full w-full flex-1"
                />

                {/* Compact floating fullscreen exit & play control when fullscreen is active */}
                {isFullscreen && (
                  <div className="fixed bottom-6 right-6 z-40 flex items-center gap-2 rounded-xl border border-white/15 bg-black/75 p-2 backdrop-blur-md">
                    <button
                      type="button"
                      onClick={handleTogglePlay}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-[#0E0F12] hover:bg-amber-400 cursor-pointer"
                      aria-label={isPlaying ? 'Pause' : 'Lecture'}
                    >
                      {isPlaying ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleFullscreen}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-white/10 px-3 text-xs font-medium text-white hover:bg-white/20 cursor-pointer"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Quitter</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Right Customization Inspector */}
              {showSettings && (
                <div className="lg:h-[58vh] lg:min-h-[400px] lg:max-h-[640px] overflow-y-auto no-scrollbar">
                  <SettingsDrawer settings={settings} onChange={updateSettings} />
                </div>
              )}
            </div>

            {/* Bottom tactile Remote Control Console */}
            <RemoteControlBar
              isPlaying={isPlaying}
              isFullscreen={isFullscreen}
              settings={settings}
              onTogglePlay={handleTogglePlay}
              onReset={handleReset}
              onSpeedDelta={handleSpeedDelta}
              onKaraokeTempoDelta={handleKaraokeTempoDelta}
              onFontSizeDelta={handleFontSizeDelta}
              onToggleFlipH={() =>
                updateSettings({ flipHorizontal: !settings.flipHorizontal })
              }
              onToggleFlipV={() =>
                updateSettings({ flipVertical: !settings.flipVertical })
              }
              onToggleFullscreen={() => void handleToggleFullscreen()}
              onModeChange={(mode: DisplayMode) => updateSettings({ mode })}
              onPrevLine={() => handleStepLine(-1)}
              onNextLine={() => handleStepLine(1)}
            />

            {/* Subtle keyboard shortcut legend */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-[#71717A]">
              <span>Espace : Lecture / Pause</span>
              <span>↑ / ↓ : Ligne</span>
              <span>+ / - : Vitesse</span>
              <span>Maj + ↑ / ↓ : Taille</span>
              <span>H / V : Inversion</span>
              <span>F : Plein écran</span>
              <span>M : Mode Karaoké</span>
            </div>
          </div>
        )}

        {/* Editor Split View (Live TV preview side-by-side) */}
        {view === 'editor' && (
          <div className="grid flex-1 gap-5 lg:grid-cols-2">
            <EditorPanel
              document={activeDoc}
              onUpdate={handleUpdateActiveDoc}
              onOpenImport={() => setShowImportModal(true)}
              onGoToRemote={() => setView('remote')}
            />
            <div className="flex h-[64vh] min-h-[460px] max-h-[700px] flex-col gap-3">
              <div className="relative flex-1 overflow-hidden rounded-xl border border-[#262932] bg-black">
                <PromptCanvas
                  title={activeDoc.title}
                  content={activeDoc.content}
                  isPlaying={isPlaying}
                  scrollProgress={scrollProgress}
                  activeLineIndex={activeLineIndex}
                  settings={settings}
                  onScrollChange={handleScrollChange}
                  onLineClick={handleLineClick}
                  onReachEnd={handleReachEnd}
                  className="h-full w-full"
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-[#262932] bg-[#16181D] px-4 py-2.5 text-xs text-[#A1A1AA]">
                <span>Aperçu TV en direct</span>
                <button
                  type="button"
                  onClick={handleTogglePlay}
                  className="inline-flex items-center gap-1.5 font-medium text-amber-400 hover:text-amber-300 cursor-pointer"
                >
                  {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                  <span>{isPlaying ? 'Mettre en pause' : 'Tester le défilement'}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Library View */}
        {view === 'library' && (
          <LibraryPanel
            documents={documents}
            activeDocId={activeDoc.id}
            onSelect={handleSelectDoc}
            onCreateNew={handleCreateNewDoc}
            onOpenImport={() => setShowImportModal(true)}
            onDuplicate={handleDuplicateDoc}
            onDelete={handleDeleteDoc}
          />
        )}
      </main>

      {/* Modals */}
      <ImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImportDoc}
      />

      <CastTVModal
        isOpen={showCastModal}
        roomId={roomId}
        tvCount={tvCount}
        wsConnected={wsConnected}
        presentationConnected={presentationConnected}
        canDirectCast={canDirectCast}
        castError={castError}
        onStartDirectCast={startDirectCast}
        onStopDirectCast={stopDirectCast}
        onClose={() => setShowCastModal(false)}
        onRegenerateRoom={handleRegenerateRoom}
      />

      {/* Offline indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#1C1F26] px-3.5 py-2 text-xs font-medium text-amber-300 shadow-lg">
          <WifiOff className="h-3.5 w-3.5" />
          <span>Mode hors ligne — Bibliothèque locale disponible.</span>
        </div>
      )}
    </div>
  );
}
