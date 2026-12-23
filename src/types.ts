export type DocumentCategory = 'chanson' | 'discours' | 'animation' | 'partition';

export type DocumentKind = 'text' | 'partition' | 'guitarpro';

export type DisplayMode = 'teleprompter' | 'karaoke';

export type TextAlignMode = 'left' | 'center';

export type ScriptFont = 'sans' | 'display' | 'mono';

export interface PartitionPage {
  index: number;
  dataUrl: string;
  width: number;
  height: number;
}

export interface PromptDocument {
  id: string;
  title: string;
  author: string;
  category: DocumentCategory;
  kind?: DocumentKind;
  pageCount?: number;
  trackCount?: number;
  guitarProTrackIndex?: number;
  guitarProFileName?: string;
  content: string;
  bpm?: number;
  transpose?: number; // semitones -6..+6
  audioName?: string; // metadata only; blob lives in IndexedDB
  updatedAt: number;
}

export interface PromptSettings {
  mode: DisplayMode;
  fontSize: number; // px on stage reference
  lineHeight: number; // multiplier e.g. 1.5
  marginX: number; // percentage 4..28
  speed: number; // pixels per second in teleprompter/partition mode (10..240)
  tabSpeed: number; // Guitar Pro playback speed multiplier (0.4..1.8)
  karaokeTempo: number; // seconds per line in karaoke auto-advance (1.2..12)
  textColor: string;
  bgColor: string;
  highlightColor: string;
  fontFamily: ScriptFont;
  textAlign: TextAlignMode;
  flipHorizontal: boolean;
  flipVertical: boolean;
  showGuide: boolean;
  guidePosition: number; // percentage 20..65
  highlightActiveLine: boolean;
  karaokeAutoLines: boolean;
  dimInactiveLines: boolean;
  partitionZoom: number; // percentage 50..150
  partitionInvert: boolean; // dark-stage mode for white sheet music
  partitionPageGap: number; // px gap between pages
  countdownSeconds: number; // 0, 3, or 5 seconds before start
  showChords: boolean; // display ChordPro chords above lyrics
  metronomeEnabled: boolean; // visual beat indicator
  metronomeSound: boolean; // optional Web Audio click
  metronomeBpm: number; // default BPM when doc has none (40..220)
  autoAdvancePlaylist: boolean; // auto-play next song when current finishes
  autoAdvanceDelaySeconds: number; // pause between chained tracks (0, 3, 5, 10)
}

export interface ScriptLine {
  index: number;
  text: string;
  isSection: boolean;
  isEmpty: boolean;
}

export interface BroadcastState {
  docId: string;
  title: string;
  author: string;
  category: DocumentCategory;
  kind?: DocumentKind;
  content: string;
  partitionPages?: PartitionPage[];
  guitarProDataBase64?: string;
  guitarProTrackIndex?: number;
  guitarProFileName?: string;
  guitarProTooLarge?: boolean;
  isPlaying: boolean;
  countdownValue?: number | null;
  scrollProgress: number; // 0..1
  activeLineIndex: number;
  transpose?: number;
  hasPrevInSetlist?: boolean;
  hasNextInSetlist?: boolean;
  setlistPosition?: string;
  settings: PromptSettings;
  updatedAt: number;
}

export interface ShowPlaylist {
  id: string;
  name: string;
  notes?: string;
  docIds: string[];
  updatedAt: number;
}

export type AppView = 'remote' | 'editor' | 'library';

export const DEFAULT_SETTINGS: PromptSettings = {
  mode: 'teleprompter',
  fontSize: 48,
  lineHeight: 1.5,
  marginX: 12,
  speed: 48,
  tabSpeed: 1.0,
  karaokeTempo: 3.4,
  textColor: '#F4F4F5',
  bgColor: '#000000',
  highlightColor: '#F59E0B',
  fontFamily: 'display',
  textAlign: 'center',
  flipHorizontal: false,
  flipVertical: false,
  showGuide: true,
  guidePosition: 36,
  highlightActiveLine: true,
  karaokeAutoLines: false,
  dimInactiveLines: true,
  partitionZoom: 92,
  partitionInvert: false,
  partitionPageGap: 20,
  countdownSeconds: 0,
  showChords: true,
  metronomeEnabled: false,
  metronomeSound: false,
  metronomeBpm: 96,
  autoAdvancePlaylist: false,
  autoAdvanceDelaySeconds: 3,
};

export const COLOR_PRESETS: Array<{
  id: string;
  label: string;
  textColor: string;
  bgColor: string;
  highlightColor: string;
}> = [
  {
    id: 'studio-noir',
    label: 'Noir Studio',
    textColor: '#F4F4F5',
    bgColor: '#000000',
    highlightColor: '#F59E0B',
  },
  {
    id: 'karaoke-scene',
    label: 'Scène Karaoké',
    textColor: '#FFFFFF',
    bgColor: '#090D16',
    highlightColor: '#FBBF24',
  },
  {
    id: 'ivoire-chaud',
    label: 'Ivoire Doux',
    textColor: '#FEF3C7',
    bgColor: '#0B0A09',
    highlightColor: '#34D399',
  },
  {
    id: 'emeraude-scene',
    label: 'Contraste Vert',
    textColor: '#ECFDF5',
    bgColor: '#02150E',
    highlightColor: '#F59E0B',
  },
  {
    id: 'papier-clair',
    label: 'Jour / Papier',
    textColor: '#111827',
    bgColor: '#F8FAFC',
    highlightColor: '#D97706',
  },
];
