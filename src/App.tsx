import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ListMusic,
  Minimize2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Tv,
  Upload,
  WifiOff,
} from 'lucide-react';
import {
  AppView,
  BroadcastState,
  DisplayMode,
  PartitionPage,
  PromptDocument,
  PromptSettings,
  ShowPlaylist,
} from './types';
import {
  generateRoomCode,
  loadActiveDocId,
  loadActivePlaylistId,
  loadLibrary,
  loadPlaylists,
  loadRoomId,
  loadSettings,
  saveActiveDocId,
  saveActivePlaylistId,
  saveLibrary,
  savePlaylists,
  saveRoomId,
  saveSetlist,
  saveSettings,
} from './utils/storage';
import {
  deletePartitionPages,
  loadPartitionPages,
  savePartitionPages,
} from './utils/partitionStore';
import {
  deleteGuitarProFile,
  loadGuitarProFile,
  saveGuitarProFile,
  uint8ArrayToBase64,
} from './utils/guitarProStore';
import { deleteAudioTrack } from './utils/audioStore';
import { exportFullBackup, importFullBackup } from './utils/backup';
import { contentHasChords } from './utils/chordPro';
import { getReadableLineIndices, parseScriptLines } from './utils/scriptParser';
import { useBroadcastSync } from './hooks/useBroadcastSync';
import { PromptCanvas } from './components/PromptCanvas';
import { PartitionCanvas } from './components/PartitionCanvas';
import { GuitarProCanvas } from './components/GuitarProCanvas';
import { RemoteControlBar } from './components/RemoteControlBar';
import { SettingsDrawer } from './components/SettingsDrawer';
import { LibraryPanel } from './components/LibraryPanel';
import { PlaylistDrawer } from './components/PlaylistDrawer';
import { EditorPanel } from './components/EditorPanel';
import { ImportModal, ImportPayload } from './components/ImportModal';
import {
  CreationMode,
  CreationStudioModal,
  GeneratedDocumentPayload,
} from './components/CreationStudioModal';
import { CastTVModal } from './components/CastTVModal';
import { MusicAIExportModal } from './components/MusicAIExportModal';
import { TVReceiverView } from './components/TVReceiverView';
import { MobileRemoteView } from './components/MobileRemoteView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AudioTrackBar } from './components/AudioTrackBar';
import { MetronomeBadge } from './components/MetronomeBadge';

export default function App() {
  if (typeof window !== 'undefined') {
    const path = window.location.pathname;
    const search = window.location.search;
    if (path.startsWith('/tv') || search.includes('view=tv')) {
      return <TVReceiverView />;
    }
    if (path.startsWith('/remote') || search.includes('view=remote')) {
      return <MobileRemoteView />;
    }
  }

  return <StudioApp />;
}

function StudioApp() {
  const initialDocs = useMemo(() => loadLibrary(), []);
  const initialPlaylists = useMemo(
    () => loadPlaylists(initialDocs.slice(0, 3).map((d) => d.id)),
    [initialDocs]
  );
  const [documents, setDocuments] = useState<PromptDocument[]>(initialDocs);
  const [playlists, setPlaylists] = useState<ShowPlaylist[]>(initialPlaylists);
  const [activePlaylistId, setActivePlaylistId] = useState<string>(() =>
    loadActivePlaylistId(initialPlaylists[0].id)
  );
  const [activeDocId, setActiveDocId] = useState<string>(() =>
    loadActiveDocId(initialDocs[0].id)
  );
  const [settings, setSettings] = useState<PromptSettings>(() => loadSettings());
  const [roomId, setRoomId] = useState<string>(() => loadRoomId());

  const [view, setView] = useState<AppView>('remote');
  const [librarySection, setLibrarySection] = useState<'all' | 'playlists'>('all');
  const [libraryKey, setLibraryKey] = useState(0);
  const [showSettings, setShowSettings] = useState(true);
  const [showPlaylistDrawer, setShowPlaylistDrawer] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showCreationModal, setShowCreationModal] = useState(false);
  const [creationMode, setCreationMode] = useState<CreationMode>('song-from-idea');
  const [creationSourceDocId, setCreationSourceDocId] = useState<string | undefined>(undefined);
  const [showMusicAIModal, setShowMusicAIModal] = useState(false);
  const [showCastModal, setShowCastModal] = useState(false);
  const [statusNotice, setStatusNotice] = useState<string | null>(null);
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);
  const [countdownValue, setCountdownValue] = useState<number | null>(null);
  const [resetSignal, setResetSignal] = useState(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeLineIndex, setActiveLineIndex] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [activePartitionPages, setActivePartitionPages] = useState<PartitionPage[]>([]);
  const [activeGuitarProBytes, setActiveGuitarProBytes] = useState<Uint8Array | null>(null);
  const [activeGuitarProBase64, setActiveGuitarProBase64] = useState<string | undefined>(undefined);
  const [activeGuitarProTooLarge, setActiveGuitarProTooLarge] = useState(false);
  const [autoAdvancePending, setAutoAdvancePending] = useState<{
    nextDocId: string;
    nextTitle: string;
    secondsLeft: number;
  } | null>(null);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const countdownTimerRef = useRef<number | null>(null);
  const autoAdvanceTimerRef = useRef<number | null>(null);

  const activeDoc = useMemo(
    () => documents.find((d) => d.id === activeDocId) || documents[0],
    [documents, activeDocId]
  );

  const isPartitionDoc = activeDoc.kind === 'partition';
  const isGuitarProDoc = activeDoc.kind === 'guitarpro';
  const isScoreDoc = isPartitionDoc || isGuitarProDoc;
  const docHasChords = useMemo(
    () => !isScoreDoc && contentHasChords(activeDoc.content),
    [isScoreDoc, activeDoc.content]
  );

  const activePlaylist = useMemo(
    () => playlists.find((p) => p.id === activePlaylistId) || playlists[0],
    [playlists, activePlaylistId]
  );

  // Ordered valid active playlist IDs
  const validSetlistIds = useMemo(
    () => activePlaylist.docIds.filter((id) => documents.some((d) => d.id === id)),
    [activePlaylist.docIds, documents]
  );
  const setlistIndex = validSetlistIds.indexOf(activeDoc.id);
  const hasPrevInSetlist = setlistIndex > 0;
  const hasNextInSetlist = setlistIndex >= 0 && setlistIndex < validSetlistIds.length - 1;
  const setlistPosition =
    setlistIndex >= 0
      ? `${activePlaylist.name} · ${setlistIndex + 1} / ${validSetlistIds.length}`
      : undefined;

  const showNotice = useCallback((message: string) => {
    setStatusNotice(message);
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev === message ? null : prev));
    }, 3200);
  }, []);

  // Load partition page images from IndexedDB
  useEffect(() => {
    let cancelled = false;
    if (!isPartitionDoc) {
      setActivePartitionPages([]);
      return;
    }
    loadPartitionPages(activeDoc.id).then((pages) => {
      if (!cancelled) setActivePartitionPages(pages);
    });
    return () => {
      cancelled = true;
    };
  }, [activeDoc.id, isPartitionDoc]);

  // Load Guitar Pro binary bytes from IndexedDB
  useEffect(() => {
    let cancelled = false;
    if (!isGuitarProDoc) {
      setActiveGuitarProBytes(null);
      setActiveGuitarProBase64(undefined);
      setActiveGuitarProTooLarge(false);
      return;
    }
    loadGuitarProFile(activeDoc.id).then((bytes) => {
      if (cancelled) return;
      setActiveGuitarProBytes(bytes);
      if (bytes && bytes.length > 0 && bytes.length <= 1.5 * 1024 * 1024) {
        setActiveGuitarProBase64(uint8ArrayToBase64(bytes));
        setActiveGuitarProTooLarge(false);
      } else {
        setActiveGuitarProBase64(undefined);
        setActiveGuitarProTooLarge(Boolean(bytes && bytes.length > 1.5 * 1024 * 1024));
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activeDoc.id, isGuitarProDoc]);

  const parsedLines = useMemo(
    () => parseScriptLines(activeDoc?.content || ''),
    [activeDoc?.content]
  );
  const readableIndices = useMemo(
    () => getReadableLineIndices(parsedLines),
    [parsedLines]
  );

  useEffect(() => {
    if (isScoreDoc) return;
    if (readableIndices.length > 0 && !readableIndices.includes(activeLineIndex)) {
      setActiveLineIndex(readableIndices[0]);
    }
  }, [readableIndices, activeLineIndex, isScoreDoc]);

  // Persist locally
  useEffect(() => saveLibrary(documents), [documents]);
  useEffect(() => {
    savePlaylists(playlists);
    if (activePlaylist) saveSetlist(activePlaylist.docIds);
  }, [playlists, activePlaylist]);
  useEffect(() => {
    if (activePlaylist) saveActivePlaylistId(activePlaylist.id);
  }, [activePlaylist]);
  useEffect(() => {
    if (activeDoc) saveActiveDocId(activeDoc.id);
  }, [activeDoc]);
  useEffect(() => saveSettings(settings), [settings]);
  useEffect(() => saveRoomId(roomId), [roomId]);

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

  const cancelAutoAdvance = useCallback(() => {
    if (autoAdvanceTimerRef.current !== null) {
      window.clearInterval(autoAdvanceTimerRef.current);
      autoAdvanceTimerRef.current = null;
    }
    setAutoAdvancePending(null);
  }, []);

  const cancelCountdown = useCallback(() => {
    if (countdownTimerRef.current !== null) {
      window.clearInterval(countdownTimerRef.current);
      countdownTimerRef.current = null;
    }
    setCountdownValue(null);
  }, []);

  useEffect(
    () => () => {
      cancelCountdown();
      cancelAutoAdvance();
    },
    [cancelCountdown, cancelAutoAdvance]
  );

  const handleTogglePlay = useCallback(() => {
    if (autoAdvancePending) {
      cancelAutoAdvance();
      return;
    }
    if (countdownValue !== null) {
      cancelCountdown();
      return;
    }
    if (isPlaying) {
      setIsPlaying(false);
      return;
    }
    if (settings.countdownSeconds > 0) {
      let remaining = settings.countdownSeconds;
      setCountdownValue(remaining);
      countdownTimerRef.current = window.setInterval(() => {
        remaining -= 1;
        if (remaining <= 0) {
          cancelCountdown();
          setIsPlaying(true);
        } else {
          setCountdownValue(remaining);
        }
      }, 1000);
    } else {
      setIsPlaying(true);
    }
  }, [autoAdvancePending, cancelAutoAdvance, countdownValue, isPlaying, settings.countdownSeconds, cancelCountdown]);

  const handleSelectDoc = useCallback(
    (docId: string, stayInView = false, autoPlay = false) => {
      cancelCountdown();
      cancelAutoAdvance();
      setActiveDocId(docId);
      setIsPlaying(autoPlay);
      setScrollProgress(0);
      setResetSignal((s) => s + 1);
      const doc = documents.find((d) => d.id === docId);
      if (doc?.kind === 'partition') {
        setActiveLineIndex(0);
      } else if (doc?.kind === 'guitarpro') {
        setActiveLineIndex(doc.guitarProTrackIndex || 0);
      } else if (doc) {
        const nextIndices = getReadableLineIndices(parseScriptLines(doc.content));
        setActiveLineIndex(nextIndices[0] ?? 0);
      }
      if (!stayInView) setView('remote');
    },
    [documents, cancelCountdown, cancelAutoAdvance]
  );

  const handleReachEnd = useCallback(() => {
    setIsPlaying(false);
    if (!settings.autoAdvancePlaylist || !hasNextInSetlist) return;

    const nextId = validSetlistIds[setlistIndex + 1];
    const nextDoc = documents.find((d) => d.id === nextId);
    if (!nextDoc) return;

    const delay = Math.max(0, settings.autoAdvanceDelaySeconds ?? 3);
    if (delay === 0) {
      handleSelectDoc(nextId, true, true);
      showNotice(`Enchaînement : ${nextDoc.title}`);
      return;
    }

    cancelAutoAdvance();
    let remaining = delay;
    setAutoAdvancePending({ nextDocId: nextId, nextTitle: nextDoc.title, secondsLeft: remaining });
    autoAdvanceTimerRef.current = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        cancelAutoAdvance();
        handleSelectDoc(nextId, true, true);
        showNotice(`Enchaînement : ${nextDoc.title}`);
      } else {
        setAutoAdvancePending({
          nextDocId: nextId,
          nextTitle: nextDoc.title,
          secondsLeft: remaining,
        });
      }
    }, 1000);
  }, [
    settings.autoAdvancePlaylist,
    settings.autoAdvanceDelaySeconds,
    hasNextInSetlist,
    validSetlistIds,
    setlistIndex,
    documents,
    handleSelectDoc,
    cancelAutoAdvance,
    showNotice,
  ]);

  const handlePrevSetlistDoc = useCallback(() => {
    const seq = validSetlistIds.length > 0 ? validSetlistIds : documents.map((d) => d.id);
    const idx = seq.indexOf(activeDoc.id);
    if (idx > 0) handleSelectDoc(seq[idx - 1], true);
  }, [validSetlistIds, documents, activeDoc.id, handleSelectDoc]);

  const handleNextSetlistDoc = useCallback(() => {
    const seq = validSetlistIds.length > 0 ? validSetlistIds : documents.map((d) => d.id);
    const idx = seq.indexOf(activeDoc.id);
    if (idx >= 0 && idx < seq.length - 1) handleSelectDoc(seq[idx + 1], true);
  }, [validSetlistIds, documents, activeDoc.id, handleSelectDoc]);

  const broadcastState = useMemo<BroadcastState>(
    () => ({
      docId: activeDoc.id,
      title: activeDoc.title,
      author: activeDoc.author,
      category: activeDoc.category,
      kind: activeDoc.kind || 'text',
      content: activeDoc.content,
      partitionPages: isPartitionDoc ? activePartitionPages : undefined,
      guitarProDataBase64: isGuitarProDoc ? activeGuitarProBase64 : undefined,
      guitarProTrackIndex: isGuitarProDoc ? activeDoc.guitarProTrackIndex || 0 : undefined,
      guitarProFileName: isGuitarProDoc ? activeDoc.guitarProFileName : undefined,
      guitarProTooLarge: isGuitarProDoc ? activeGuitarProTooLarge : undefined,
      isPlaying,
      countdownValue,
      scrollProgress,
      activeLineIndex,
      transpose: activeDoc.transpose || 0,
      hasPrevInSetlist,
      hasNextInSetlist,
      setlistPosition,
      settings,
      updatedAt: Date.now(),
    }),
    [
      activeDoc,
      isPartitionDoc,
      isGuitarProDoc,
      activePartitionPages,
      activeGuitarProBase64,
      activeGuitarProTooLarge,
      isPlaying,
      countdownValue,
      scrollProgress,
      activeLineIndex,
      hasPrevInSetlist,
      hasNextInSetlist,
      setlistPosition,
      settings,
    ]
  );

  const handleResetRef = useRef<() => void>(() => {});
  const handleSpeedDeltaRef = useRef<(d: number) => void>(() => {});
  const handleStepLineRef = useRef<(s: -1 | 1) => void>(() => {});
  const handleTogglePlayRef = useRef(handleTogglePlay);
  handleTogglePlayRef.current = handleTogglePlay;
  const handlePrevDocRef = useRef(handlePrevSetlistDoc);
  handlePrevDocRef.current = handlePrevSetlistDoc;
  const handleNextDocRef = useRef(handleNextSetlistDoc);
  handleNextDocRef.current = handleNextSetlistDoc;

  const handleRemoteCommand = useCallback(
    (command: string, payload?: unknown) => {
      if (command === 'togglePlay') {
        handleTogglePlayRef.current();
      } else if (command === 'reset') {
        handleResetRef.current();
      } else if (command === 'speedDelta' && typeof payload === 'number') {
        handleSpeedDeltaRef.current(payload);
      } else if (command === 'stepLine' && (payload === -1 || payload === 1)) {
        handleStepLineRef.current(payload);
      } else if (command === 'prevDoc') {
        handlePrevDocRef.current();
      } else if (command === 'nextDoc') {
        handleNextDocRef.current();
      } else if (command === 'setMode' && (payload === 'teleprompter' || payload === 'karaoke')) {
        setSettings((prev) => ({ ...prev, mode: payload }));
      } else if (command === 'toggleInvert') {
        setSettings((prev) => ({ ...prev, partitionInvert: !prev.partitionInvert }));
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

  // Push full state whenever key document/settings/playback props change or a device joins
  const lastBroadcastKeyRef = useRef('');
  useEffect(() => {
    const key = JSON.stringify({
      docId: broadcastState.docId,
      title: broadcastState.title,
      kind: broadcastState.kind,
      content: broadcastState.content,
      pageCount: broadcastState.partitionPages?.length || 0,
      hasGpData: Boolean(broadcastState.guitarProDataBase64),
      gpTrack: broadcastState.guitarProTrackIndex || 0,
      isPlaying: broadcastState.isPlaying,
      countdownValue: broadcastState.countdownValue,
      transpose: broadcastState.transpose,
      setlistPosition: broadcastState.setlistPosition,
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

  const handleReset = useCallback(() => {
    cancelCountdown();
    cancelAutoAdvance();
    setIsPlaying(false);
    setScrollProgress(0);
    setResetSignal((s) => s + 1);
    const first = isGuitarProDoc
      ? activeDoc.guitarProTrackIndex || 0
      : isPartitionDoc
        ? 0
        : readableIndices[0] ?? 0;
    setActiveLineIndex(first);
    sendScroll(0, first);
  }, [cancelCountdown, cancelAutoAdvance, isGuitarProDoc, isPartitionDoc, activeDoc.guitarProTrackIndex, readableIndices, sendScroll]);
  handleResetRef.current = handleReset;

  const handleSpeedDelta = useCallback(
    (delta: number) => {
      if (isGuitarProDoc) {
        setSettings((prev) => ({
          ...prev,
          tabSpeed: Math.max(
            0.4,
            Math.min(1.8, Number(((prev.tabSpeed || 1) + (delta > 0 ? 0.1 : -0.1)).toFixed(2)))
          ),
        }));
        return;
      }
      setSettings((prev) => ({
        ...prev,
        speed: Math.max(8, Math.min(200, prev.speed + delta)),
      }));
    },
    [isGuitarProDoc]
  );
  handleSpeedDeltaRef.current = handleSpeedDelta;

  const handleTabSpeedDelta = useCallback((delta: number) => {
    setSettings((prev) => ({
      ...prev,
      tabSpeed: Math.max(0.4, Math.min(1.8, Number(((prev.tabSpeed || 1) + delta).toFixed(2)))),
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

  const handlePartitionZoomDelta = useCallback((delta: number) => {
    setSettings((prev) => ({
      ...prev,
      partitionZoom: Math.max(45, Math.min(145, prev.partitionZoom + delta)),
    }));
  }, []);

  const handleGuitarProTrackChange = useCallback(
    (trackIndex: number) => {
      setDocuments((prev) =>
        prev.map((doc) =>
          doc.id === activeDoc.id ? { ...doc, guitarProTrackIndex: trackIndex } : doc
        )
      );
      setActiveLineIndex(trackIndex);
    },
    [activeDoc.id]
  );

  const handleStepLine = useCallback(
    (step: -1 | 1) => {
      if (isGuitarProDoc) {
        const totalTracks = Math.max(1, activeDoc.trackCount || 1);
        const curTrack = activeDoc.guitarProTrackIndex || 0;
        const nextTrack = Math.max(0, Math.min(totalTracks - 1, curTrack + step));
        handleGuitarProTrackChange(nextTrack);
        return;
      }
      if (isPartitionDoc) {
        const total = Math.max(1, activePartitionPages.length);
        const nextPage = Math.max(0, Math.min(total - 1, activeLineIndex + step));
        const nextProgress = total > 1 ? nextPage / (total - 1) : 0;
        setActiveLineIndex(nextPage);
        setScrollProgress(nextProgress);
        sendScroll(nextProgress, nextPage);
        return;
      }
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
    [
      isGuitarProDoc,
      activeDoc.trackCount,
      activeDoc.guitarProTrackIndex,
      handleGuitarProTrackChange,
      isPartitionDoc,
      activePartitionPages.length,
      readableIndices,
      activeLineIndex,
      sendScroll,
    ]
  );
  handleStepLineRef.current = handleStepLine;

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

  // Keyboard shortcuts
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
      if (
        isTextEntryElement(e.target) ||
        showImportModal ||
        showCastModal ||
        showCreationModal ||
        showMusicAIModal
      ) {
        return;
      }

      const isSpace = e.code === 'Space' || e.key === ' ' || e.key === 'Spacebar';
      if (isSpace) {
        e.preventDefault();
        e.stopPropagation();
        if (e.repeat) return;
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
        if (e.shiftKey) {
          if (isScoreDoc) handlePartitionZoomDelta(5);
          else handleFontSizeDelta(4);
        } else {
          handleStepLine(-1);
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (e.shiftKey) {
          if (isScoreDoc) handlePartitionZoomDelta(-5);
          else handleFontSizeDelta(-4);
        } else {
          handleStepLine(1);
        }
      } else if (e.key === 'ArrowLeft' && e.altKey) {
        e.preventDefault();
        handlePrevSetlistDoc();
      } else if (e.key === 'ArrowRight' && e.altKey) {
        e.preventDefault();
        handleNextSetlistDoc();
      } else if (e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void handleToggleFullscreen();
      } else if (e.key.toLowerCase() === 'h') {
        updateSettings({ flipHorizontal: !settings.flipHorizontal });
      } else if (e.key.toLowerCase() === 'v') {
        updateSettings({ flipVertical: !settings.flipVertical });
      } else if (e.key.toLowerCase() === 'r') {
        handleReset();
      } else if (e.key.toLowerCase() === 'm' && !isScoreDoc) {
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
    showCreationModal,
    showMusicAIModal,
    isScoreDoc,
    handleTogglePlay,
    handleSpeedDelta,
    handleFontSizeDelta,
    handlePartitionZoomDelta,
    handleStepLine,
    handlePrevSetlistDoc,
    handleNextSetlistDoc,
    handleToggleFullscreen,
    updateSettings,
    handleReset,
    settings.flipHorizontal,
    settings.flipVertical,
    settings.mode,
  ]);

  const handleCreateNewDoc = () => {
    const created: PromptDocument = {
      id: `doc-${Date.now()}`,
      title: 'Nouveau texte',
      author: '',
      category: 'discours',
      kind: 'text',
      content: '[Introduction]\nÉcrivez ou collez votre texte ici.',
      updatedAt: Date.now(),
    };
    setDocuments((prev) => [created, ...prev]);
    setActiveDocId(created.id);
    setIsPlaying(false);
    setScrollProgress(0);
    setView('editor');
  };

  const openCreationStudio = (mode: CreationMode = 'song-from-idea', sourceDocId?: string) => {
    setCreationMode(mode);
    setCreationSourceDocId(sourceDocId);
    setShowCreationModal(true);
  };

  const handleSaveGeneratedDoc = (
    payload: GeneratedDocumentPayload,
    options: { addToPlaylist: boolean; targetView: 'remote' | 'editor' }
  ) => {
    const newId = `doc-${Date.now()}`;
    const created: PromptDocument = {
      id: newId,
      title: payload.title,
      author: payload.author,
      category: payload.category,
      kind: 'text',
      bpm: payload.bpm,
      content: payload.content,
      updatedAt: Date.now(),
    };
    setDocuments((prev) => [created, ...prev]);
    if (options.addToPlaylist) {
      setPlaylists((prev) =>
        prev.map((pl) =>
          pl.id === activePlaylist.id
            ? { ...pl, docIds: [...pl.docIds, newId], updatedAt: Date.now() }
            : pl
        )
      );
    }
    setActivePartitionPages([]);
    setActiveGuitarProBytes(null);
    setActiveGuitarProBase64(undefined);
    setActiveDocId(newId);
    setIsPlaying(false);
    setScrollProgress(0);
    setResetSignal((s) => s + 1);
    const nextIndices = getReadableLineIndices(parseScriptLines(payload.content));
    setActiveLineIndex(nextIndices[0] ?? 0);
    setShowCreationModal(false);
    setView(options.targetView);
    showNotice(
      options.addToPlaylist
        ? `« ${created.title} » enregistré et ajouté à « ${activePlaylist.name} ».`
        : `« ${created.title} » enregistré dans votre bibliothèque.`
    );
  };

  const handleImportDoc = (payload: ImportPayload) => {
    const newId = `doc-${Date.now()}`;
    const pages = payload.partitionPages || [];
    const created: PromptDocument = {
      id: newId,
      title: payload.title,
      author: payload.author,
      category: payload.category,
      kind: payload.kind,
      pageCount: payload.kind === 'partition' ? pages.length : undefined,
      trackCount: payload.kind === 'guitarpro' ? payload.trackCount || 1 : undefined,
      guitarProTrackIndex: payload.kind === 'guitarpro' ? 0 : undefined,
      guitarProFileName: payload.kind === 'guitarpro' ? payload.guitarProFileName : undefined,
      bpm: payload.bpm,
      content: payload.content,
      updatedAt: Date.now(),
    };

    if (payload.kind === 'guitarpro' && payload.guitarProData) {
      setActivePartitionPages([]);
      setActiveGuitarProBytes(payload.guitarProData);
      if (payload.guitarProData.length <= 1.5 * 1024 * 1024) {
        setActiveGuitarProBase64(uint8ArrayToBase64(payload.guitarProData));
        setActiveGuitarProTooLarge(false);
      } else {
        setActiveGuitarProBase64(undefined);
        setActiveGuitarProTooLarge(true);
      }
      void saveGuitarProFile(newId, payload.guitarProData);
      setActiveLineIndex(0);
    } else if (payload.kind === 'partition' && pages.length > 0) {
      setActivePartitionPages(pages);
      setActiveGuitarProBytes(null);
      setActiveGuitarProBase64(undefined);
      void savePartitionPages(newId, pages);
      setActiveLineIndex(0);
    } else {
      setActivePartitionPages([]);
      setActiveGuitarProBytes(null);
      setActiveGuitarProBase64(undefined);
      const nextIndices = getReadableLineIndices(parseScriptLines(payload.content));
      setActiveLineIndex(nextIndices[0] ?? 0);
    }

    setDocuments((prev) => [created, ...prev]);
    setActiveDocId(newId);
    setIsPlaying(false);
    setScrollProgress(0);
    setResetSignal((s) => s + 1);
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
    const copyId = `doc-${Date.now()}`;
    const copy: PromptDocument = {
      ...source,
      id: copyId,
      title: `${source.title} (copie)`,
      audioName: undefined,
      updatedAt: Date.now(),
    };
    if (source.kind === 'partition') {
      void loadPartitionPages(source.id).then((pages) => {
        if (pages.length > 0) return savePartitionPages(copyId, pages);
      });
    } else if (source.kind === 'guitarpro') {
      void loadGuitarProFile(source.id).then((bytes) => {
        if (bytes && bytes.length > 0) return saveGuitarProFile(copyId, bytes);
      });
    }
    setDocuments((prev) => [copy, ...prev]);
  };

  const handleDeleteDoc = (docId: string) => {
    if (documents.length <= 1) return;
    const target = documents.find((d) => d.id === docId);
    if (target?.kind === 'partition') void deletePartitionPages(docId);
    if (target?.kind === 'guitarpro') void deleteGuitarProFile(docId);
    void deleteAudioTrack(docId);
    const next = documents.filter((d) => d.id !== docId);
    setDocuments(next);
    setPlaylists((prev) =>
      prev.map((pl) => ({
        ...pl,
        docIds: pl.docIds.filter((id) => id !== docId),
      }))
    );
    if (activeDocId === docId) {
      setActiveDocId(next[0].id);
      setIsPlaying(false);
      setScrollProgress(0);
    }
  };

  const handleCreatePlaylist = (name: string, notes = '') => {
    const newPl: ShowPlaylist = {
      id: `pl-${Date.now()}`,
      name,
      notes,
      docIds: [],
      updatedAt: Date.now(),
    };
    setPlaylists((prev) => [...prev, newPl]);
    setActivePlaylistId(newPl.id);
    showNotice(`Playlist « ${name} » créée.`);
  };

  const handleUpdatePlaylist = (
    playlistId: string,
    patch: Partial<Pick<ShowPlaylist, 'name' | 'notes'>>
  ) => {
    setPlaylists((prev) =>
      prev.map((pl) =>
        pl.id === playlistId ? { ...pl, ...patch, updatedAt: Date.now() } : pl
      )
    );
  };

  const handleDuplicatePlaylist = (playlistId: string) => {
    const src = playlists.find((p) => p.id === playlistId);
    if (!src) return;
    const copy: ShowPlaylist = {
      ...src,
      id: `pl-${Date.now()}`,
      name: `${src.name} (copie)`,
      docIds: [...src.docIds],
      updatedAt: Date.now(),
    };
    setPlaylists((prev) => [...prev, copy]);
    setActivePlaylistId(copy.id);
    showNotice(`Playlist « ${copy.name} » créée.`);
  };

  const handleDeletePlaylist = (playlistId: string) => {
    if (playlists.length <= 1) return;
    const next = playlists.filter((p) => p.id !== playlistId);
    setPlaylists(next);
    if (activePlaylistId === playlistId) {
      setActivePlaylistId(next[0].id);
    }
  };

  const handleToggleInPlaylist = (docId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== activePlaylist.id) return pl;
        const exists = pl.docIds.includes(docId);
        return {
          ...pl,
          docIds: exists ? pl.docIds.filter((id) => id !== docId) : [...pl.docIds, docId],
          updatedAt: Date.now(),
        };
      })
    );
  };

  const handleAddToPlaylist = (docId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== activePlaylist.id || pl.docIds.includes(docId)) return pl;
        return { ...pl, docIds: [...pl.docIds, docId], updatedAt: Date.now() };
      })
    );
  };

  const handleMovePlaylistItem = (docId: string, direction: -1 | 1) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== activePlaylist.id) return pl;
        const idx = pl.docIds.indexOf(docId);
        const nextIdx = idx + direction;
        if (idx < 0 || nextIdx < 0 || nextIdx >= pl.docIds.length) return pl;
        const copy = [...pl.docIds];
        [copy[idx], copy[nextIdx]] = [copy[nextIdx], copy[idx]];
        return { ...pl, docIds: copy, updatedAt: Date.now() };
      })
    );
  };

  const handleReorderPlaylistItems = (fromIndex: number, toIndex: number) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== activePlaylist.id) return pl;
        const valid = pl.docIds.filter((id) => documents.some((d) => d.id === id));
        if (fromIndex < 0 || toIndex < 0 || fromIndex >= valid.length || toIndex >= valid.length) {
          return pl;
        }
        const [moved] = valid.splice(fromIndex, 1);
        valid.splice(toIndex, 0, moved);
        return { ...pl, docIds: valid, updatedAt: Date.now() };
      })
    );
  };

  const handleClearPlaylist = () => {
    setPlaylists((prev) =>
      prev.map((pl) => (pl.id === activePlaylist.id ? { ...pl, docIds: [], updatedAt: Date.now() } : pl))
    );
  };

  const handleLaunchPlaylist = () => {
    const firstId = activePlaylist.docIds.find((id) => documents.some((d) => d.id === id));
    if (firstId) {
      handleSelectDoc(firstId, false);
      showNotice(`Spectacle « ${activePlaylist.name} » lancé.`);
    }
  };

  const handleExportBackup = () => {
    void exportFullBackup(documents, activePlaylist.docIds, settings, playlists, activePlaylist.id)
      .then(() => showNotice('Sauvegarde exportée avec succès.'))
      .catch(() => showNotice('Impossible d’exporter la sauvegarde.'));
  };

  const handleImportBackup = (file: File) => {
    void importFullBackup(file)
      .then((backup) => {
        setDocuments(backup.documents);
        if (backup.playlists && backup.playlists.length > 0) {
          setPlaylists(backup.playlists);
          setActivePlaylistId(
            backup.activePlaylistId && backup.playlists.some((p) => p.id === backup.activePlaylistId)
              ? backup.activePlaylistId
              : backup.playlists[0].id
          );
        } else {
          const migrated: ShowPlaylist = {
            id: 'pl-restored',
            name: 'Mon spectacle',
            notes: '',
            docIds: backup.setlist || [],
            updatedAt: Date.now(),
          };
          setPlaylists([migrated]);
          setActivePlaylistId(migrated.id);
        }
        if (backup.settings) setSettings((prev) => ({ ...prev, ...backup.settings }));
        setActiveDocId(backup.documents[0].id);
        setIsPlaying(false);
        setScrollProgress(0);
        showNotice(`Sauvegarde restaurée (${backup.documents.length} éléments).`);
      })
      .catch((err) => {
        showNotice(err instanceof Error ? err.message : 'Sauvegarde invalide.');
      });
  };

  const handleRegenerateRoom = () => setRoomId(generateRoomCode());

  return (
    <div className="flex min-h-screen flex-col bg-[#0E0F12] text-[#F4F4F5]">
      {/* Strict 3-zone top navigation bar */}
      <header className="sticky top-0 z-40 flex h-16 items-center justify-between gap-8 border-b border-[#232630] bg-[#0E0F12]/95 px-5 backdrop-blur-md lg:px-7">
        <button
          type="button"
          onClick={() => setView('remote')}
          className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer"
        >
          Téléprompteur Pro
        </button>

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
                view === item.id ? 'text-white' : 'text-[#A1A1AA] hover:text-white'
              }`}
            >
              {item.label}
              {view === item.id && (
                <span className="absolute right-0 -bottom-[19px] left-0 h-0.5 bg-amber-500" />
              )}
            </button>
          ))}
        </nav>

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
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-4 px-4 py-5 lg:px-7">
        {/* Contextual studio sub-toolbar */}
        {view !== 'library' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#A1A1AA]">
                <span>
                  {isGuitarProDoc
                    ? `Guitar Pro · ${activeDoc.trackCount || 1} piste${
                        (activeDoc.trackCount || 1) > 1 ? 's' : ''
                      }`
                    : activeDoc.category === 'chanson'
                      ? 'Chanson'
                      : activeDoc.category === 'partition'
                        ? `Partition · ${activePartitionPages.length || activeDoc.pageCount || 1} page${
                            (activePartitionPages.length || activeDoc.pageCount || 1) > 1 ? 's' : ''
                          }`
                        : activeDoc.category === 'discours'
                          ? 'Discours'
                          : 'Animation'}
                </span>
                {setlistPosition && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#D4D4D8]">{setlistPosition}</span>
                  </>
                )}
                <span aria-hidden="true">·</span>
                <span className="font-mono text-[#D4D4D8]">{roomId}</span>
                {(tvCount > 0 || presentationConnected) && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1.5 font-medium text-emerald-400">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                      {tvCount + (presentationConnected ? 1 : 0)} appareil
                      {tvCount + (presentationConnected ? 1 : 0) > 1 ? 's connectés' : ' connecté'}
                    </span>
                  </>
                )}
              </div>
              <h1 className="truncate text-lg font-bold tracking-tight text-white">
                {activeDoc.title}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {settings.metronomeEnabled && (
                <MetronomeBadge
                  bpm={activeDoc.bpm || settings.metronomeBpm}
                  isPlaying={isPlaying}
                  soundEnabled={settings.metronomeSound}
                />
              )}

              {/* Quick Playlist drawer + Prev / Next buttons */}
              <div className="inline-flex items-center rounded-lg border border-[#2C303B] bg-[#16181D] p-0.5">
                <button
                  type="button"
                  onClick={handlePrevSetlistDoc}
                  disabled={!hasPrevInSetlist && validSetlistIds.length > 0}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#D4D4D8] hover:bg-[#262932] hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Morceau précédent (Alt + ←)"
                  aria-label="Morceau précédent"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setShowPlaylistDrawer(true)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-[#E4E4E7] hover:bg-[#262932] hover:text-white cursor-pointer"
                  title="Ouvrir le programme du spectacle"
                >
                  <ListMusic className="h-3.5 w-3.5 text-amber-400" />
                  <span className="hidden sm:inline">Playlist</span>
                </button>
                <button
                  type="button"
                  onClick={handleNextSetlistDoc}
                  disabled={!hasNextInSetlist && validSetlistIds.length > 0}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#D4D4D8] hover:bg-[#262932] hover:text-white disabled:opacity-30 cursor-pointer"
                  title="Morceau suivant (Alt + →)"
                  aria-label="Morceau suivant"
                >
                  <SkipForward className="h-3.5 w-3.5" />
                </button>
              </div>

              <button
                type="button"
                onClick={() => openCreationStudio('song-from-idea')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-300 hover:bg-amber-500/20 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                title="Créer un texte ou une chanson"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>Créer</span>
              </button>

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
          <div className="flex flex-1 flex-col gap-3.5">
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
                    : 'h-[54vh] min-h-[380px] max-h-[600px]'
                }`}
              >
                {isGuitarProDoc ? (
                  <GuitarProCanvas
                    title={activeDoc.title}
                    fileData={activeGuitarProBytes}
                    fileName={activeDoc.guitarProFileName}
                    selectedTrackIndex={activeDoc.guitarProTrackIndex || 0}
                    onTrackChange={handleGuitarProTrackChange}
                    isPlaying={isPlaying}
                    resetSignal={resetSignal}
                    scrollProgress={scrollProgress}
                    countdownValue={countdownValue}
                    onCancelCountdown={cancelCountdown}
                    settings={settings}
                    isTVView={isFullscreen}
                    onScrollChange={handleScrollChange}
                    onPlaybackEnd={handleReachEnd}
                    onTracksLoaded={(tracks, bpm) => {
                      if (tracks.length !== activeDoc.trackCount || bpm !== activeDoc.bpm) {
                        handleUpdateActiveDoc({ trackCount: tracks.length, bpm });
                      }
                    }}
                    className="h-full w-full flex-1"
                  />
                ) : isPartitionDoc ? (
                  <PartitionCanvas
                    title={activeDoc.title}
                    pages={activePartitionPages}
                    isPlaying={isPlaying}
                    scrollProgress={scrollProgress}
                    activePageIndex={activeLineIndex}
                    countdownValue={countdownValue}
                    onCancelCountdown={cancelCountdown}
                    settings={settings}
                    isTVView={isFullscreen}
                    onScrollChange={handleScrollChange}
                    onReachEnd={handleReachEnd}
                    className="h-full w-full flex-1"
                  />
                ) : (
                  <PromptCanvas
                    title={activeDoc.title}
                    content={activeDoc.content}
                    isPlaying={isPlaying}
                    scrollProgress={scrollProgress}
                    activeLineIndex={activeLineIndex}
                    transpose={activeDoc.transpose || 0}
                    countdownValue={countdownValue}
                    onCancelCountdown={cancelCountdown}
                    settings={settings}
                    isTVView={isFullscreen}
                    onScrollChange={handleScrollChange}
                    onLineClick={handleLineClick}
                    onReachEnd={handleReachEnd}
                    className="h-full w-full flex-1"
                  />
                )}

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
                <div className="lg:h-[54vh] lg:min-h-[380px] lg:max-h-[600px] overflow-y-auto no-scrollbar">
                  <SettingsDrawer
                    settings={settings}
                    isPartition={isPartitionDoc}
                    isGuitarPro={isGuitarProDoc}
                    hasChords={docHasChords}
                    transpose={activeDoc.transpose || 0}
                    bpm={activeDoc.bpm}
                    onTransposeChange={(next) => handleUpdateActiveDoc({ transpose: next })}
                    onBpmChange={(next) => handleUpdateActiveDoc({ bpm: next })}
                    onChange={updateSettings}
                  />
                </div>
              )}
            </div>

            {/* Bottom tactile Remote Control Console */}
            <RemoteControlBar
              isPlaying={isPlaying || countdownValue !== null}
              isFullscreen={isFullscreen}
              isPartition={isPartitionDoc}
              isGuitarPro={isGuitarProDoc}
              settings={settings}
              onTogglePlay={handleTogglePlay}
              onReset={handleReset}
              onSpeedDelta={handleSpeedDelta}
              onTabSpeedDelta={handleTabSpeedDelta}
              onKaraokeTempoDelta={handleKaraokeTempoDelta}
              onFontSizeDelta={handleFontSizeDelta}
              onPartitionZoomDelta={handlePartitionZoomDelta}
              onTogglePartitionInvert={() =>
                updateSettings({ partitionInvert: !settings.partitionInvert })
              }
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

            {/* Synced Audio Backing Track Bar (hidden for Guitar Pro which has its own synth) */}
            {!isGuitarProDoc && (
              <AudioTrackBar
                docId={activeDoc.id}
                content={activeDoc.content}
                bpm={activeDoc.bpm}
                defaultBpm={settings.metronomeBpm}
                transpose={activeDoc.transpose || 0}
                audioName={activeDoc.audioName}
                isPlaying={isPlaying}
                resetSignal={resetSignal}
                activeLineIndex={activeLineIndex}
                canExportMusicAI={!isScoreDoc}
                onAttachAudioName={(name) => handleUpdateActiveDoc({ audioName: name })}
                onOpenMusicAIExport={() => setShowMusicAIModal(true)}
              />
            )}

            {/* Shortcut hints */}
            <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-[#71717A]">
              <span>Espace : Lecture / Pause</span>
              <span>↑ / ↓ : {isGuitarProDoc ? 'Piste' : isPartitionDoc ? 'Page' : 'Ligne'}</span>
              <span>+ / - : {isGuitarProDoc ? 'Tempo' : 'Vitesse'}</span>
              <span>Alt + ← / → : Playlist</span>
              <span>Maj + ↑ / ↓ : {isScoreDoc ? 'Zoom' : 'Taille'}</span>
              <span>H / V : Inversion</span>
              <span>F : Plein écran</span>
            </div>
          </div>
        )}

        {/* Editor Split View */}
        {view === 'editor' &&
          (isScoreDoc ? (
            <div className="grid flex-1 gap-5 lg:grid-cols-[360px_1fr]">
              <div className="space-y-4 rounded-xl border border-[#262932] bg-[#16181D] p-5">
                <h2 className="text-base font-semibold text-white">
                  {isGuitarProDoc ? 'Infos Guitar Pro' : 'Infos de la partition'}
                </h2>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#A1A1AA]">Titre</span>
                  <input
                    type="text"
                    value={activeDoc.title}
                    onChange={(e) =>
                      handleUpdateActiveDoc({ title: e.target.value, updatedAt: Date.now() })
                    }
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-white outline-none focus:border-amber-500"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-[#A1A1AA]">
                    Compositeur / Instrument / Tonalité
                  </span>
                  <input
                    type="text"
                    value={activeDoc.author}
                    onChange={(e) =>
                      handleUpdateActiveDoc({ author: e.target.value, updatedAt: Date.now() })
                    }
                    className="w-full rounded-lg border border-[#2C303B] bg-[#0E0F12] px-3 py-2 text-sm text-[#E4E4E7] outline-none focus:border-amber-500"
                  />
                </label>
                <button
                  type="button"
                  onClick={() => setView('remote')}
                  className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-semibold text-[#0E0F12] hover:bg-amber-400 cursor-pointer"
                >
                  Ouvrir dans la télécommande
                </button>
              </div>
              <div className="relative h-[64vh] min-h-[460px] max-h-[700px] overflow-hidden rounded-xl border border-[#262932] bg-black">
                {isGuitarProDoc ? (
                  <GuitarProCanvas
                    title={activeDoc.title}
                    fileData={activeGuitarProBytes}
                    fileName={activeDoc.guitarProFileName}
                    selectedTrackIndex={activeDoc.guitarProTrackIndex || 0}
                    onTrackChange={handleGuitarProTrackChange}
                    isPlaying={isPlaying}
                    resetSignal={resetSignal}
                    scrollProgress={scrollProgress}
                    settings={settings}
                    onScrollChange={handleScrollChange}
                    onPlaybackEnd={handleReachEnd}
                    className="h-full w-full"
                  />
                ) : (
                  <PartitionCanvas
                    title={activeDoc.title}
                    pages={activePartitionPages}
                    isPlaying={isPlaying}
                    scrollProgress={scrollProgress}
                    activePageIndex={activeLineIndex}
                    settings={settings}
                    onScrollChange={handleScrollChange}
                    onReachEnd={handleReachEnd}
                    className="h-full w-full"
                  />
                )}
              </div>
            </div>
          ) : (
            <div className="grid flex-1 gap-5 lg:grid-cols-2">
              <EditorPanel
                document={activeDoc}
                onUpdate={handleUpdateActiveDoc}
                onOpenImport={() => setShowImportModal(true)}
                onTransformToSong={() => openCreationStudio('song-from-text', activeDoc.id)}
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
                    transpose={activeDoc.transpose || 0}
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
          ))}

        {/* Library & Playlists View */}
        {view === 'library' && (
          <LibraryPanel
            key={libraryKey}
            documents={documents}
            playlists={playlists}
            activePlaylist={activePlaylist}
            activeDocId={activeDoc.id}
            initialSection={librarySection}
            onSelect={(id) => handleSelectDoc(id)}
            onCreateNew={handleCreateNewDoc}
            onOpenCreation={() => openCreationStudio('song-from-idea')}
            onOpenImport={() => setShowImportModal(true)}
            onDuplicate={handleDuplicateDoc}
            onDelete={handleDeleteDoc}
            onSelectPlaylist={setActivePlaylistId}
            onCreatePlaylist={handleCreatePlaylist}
            onUpdatePlaylist={handleUpdatePlaylist}
            onDuplicatePlaylist={handleDuplicatePlaylist}
            onDeletePlaylist={handleDeletePlaylist}
            onToggleInPlaylist={handleToggleInPlaylist}
            onAddToPlaylist={handleAddToPlaylist}
            onMovePlaylistItem={handleMovePlaylistItem}
            onReorderPlaylistItems={handleReorderPlaylistItems}
            onClearPlaylist={handleClearPlaylist}
            onLaunchPlaylist={handleLaunchPlaylist}
            autoAdvanceEnabled={Boolean(settings.autoAdvancePlaylist)}
            autoAdvanceDelay={settings.autoAdvanceDelaySeconds ?? 3}
            onToggleAutoAdvance={(enabled) => updateSettings({ autoAdvancePlaylist: enabled })}
            onChangeAutoAdvanceDelay={(seconds) =>
              updateSettings({ autoAdvanceDelaySeconds: seconds })
            }
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
          />
        )}
      </main>

      {/* Modals & Drawers */}
      <PlaylistDrawer
        isOpen={showPlaylistDrawer}
        playlists={playlists}
        activePlaylist={activePlaylist}
        documents={documents}
        activeDocId={activeDoc.id}
        autoAdvanceEnabled={Boolean(settings.autoAdvancePlaylist)}
        autoAdvanceDelay={settings.autoAdvanceDelaySeconds ?? 3}
        onToggleAutoAdvance={(enabled) => updateSettings({ autoAdvancePlaylist: enabled })}
        onChangeAutoAdvanceDelay={(seconds) =>
          updateSettings({ autoAdvanceDelaySeconds: seconds })
        }
        onSelectPlaylist={setActivePlaylistId}
        onSelectDoc={(id) => handleSelectDoc(id)}
        onManagePlaylists={() => {
          setLibrarySection('playlists');
          setLibraryKey((k) => k + 1);
          setView('library');
        }}
        onClose={() => setShowPlaylistDrawer(false)}
      />

      <ImportModal
        isOpen={showImportModal}
        onClose={() => setShowImportModal(false)}
        onImport={handleImportDoc}
      />

      <CreationStudioModal
        isOpen={showCreationModal}
        initialMode={creationMode}
        initialSourceDocId={creationSourceDocId}
        documents={documents}
        activePlaylistName={activePlaylist.name}
        onClose={() => setShowCreationModal(false)}
        onSave={handleSaveGeneratedDoc}
      />

      <MusicAIExportModal
        isOpen={showMusicAIModal}
        title={activeDoc.title}
        author={activeDoc.author}
        bpm={activeDoc.bpm || settings.metronomeBpm}
        content={activeDoc.content}
        onClose={() => setShowMusicAIModal(false)}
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

      {/* Auto-advance transition banner */}
      {autoAdvancePending && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-4 rounded-xl border border-amber-500/50 bg-[#16181D] px-5 py-3 text-sm text-white shadow-2xl">
          <span>
            Suite : <strong className="text-amber-300">{autoAdvancePending.nextTitle}</strong> dans{' '}
            <span className="font-mono font-semibold tabular-nums">
              {autoAdvancePending.secondsLeft} s
            </span>
          </span>
          <button
            type="button"
            onClick={() => {
              const id = autoAdvancePending.nextDocId;
              cancelAutoAdvance();
              handleSelectDoc(id, true, true);
            }}
            className="rounded-lg bg-amber-500 px-3 py-1 text-xs font-semibold text-[#0E0F12] hover:bg-amber-400 cursor-pointer"
          >
            Maintenant
          </button>
          <button
            type="button"
            onClick={cancelAutoAdvance}
            className="rounded-lg border border-[#343946] px-3 py-1 text-xs font-medium text-[#D4D4D8] hover:bg-[#262A34] cursor-pointer"
          >
            Annuler
          </button>
        </div>
      )}

      {/* Status notice toast */}
      {statusNotice && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-amber-500/40 bg-[#1C1F26] px-4 py-2.5 text-xs font-medium text-amber-200 shadow-xl">
          {statusNotice}
        </div>
      )}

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
