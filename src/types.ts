export type DocumentCategory = 'chanson' | 'discours' | 'animation';

export type DisplayMode = 'teleprompter' | 'karaoke';

export type TextAlignMode = 'left' | 'center';

export type ScriptFont = 'sans' | 'display' | 'mono';

export interface PromptDocument {
  id: string;
  title: string;
  author: string;
  category: DocumentCategory;
  content: string;
  bpm?: number;
  updatedAt: number;
}

export interface PromptSettings {
  mode: DisplayMode;
  fontSize: number; // px on stage reference
  lineHeight: number; // multiplier e.g. 1.5
  marginX: number; // percentage 4..28
  speed: number; // pixels per second in teleprompter mode (10..240)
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
  content: string;
  isPlaying: boolean;
  scrollProgress: number; // 0..1
  activeLineIndex: number;
  settings: PromptSettings;
  updatedAt: number;
}

export type AppView = 'remote' | 'editor' | 'library';

export const DEFAULT_SETTINGS: PromptSettings = {
  mode: 'teleprompter',
  fontSize: 48,
  lineHeight: 1.5,
  marginX: 12,
  speed: 48,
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
