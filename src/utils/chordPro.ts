const CHORD_REGEX =
  /^([A-G])([#b]?)(m|maj|min|dim|aug|sus|add|M)?(\d{0,2})((?:[#b](?:5|9|11|13)|maj7|add9|sus2|sus4)*)(\/([A-G][#b]?))?$/;

const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_TO_SHARP: Record<string, string> = {
  Db: 'C#',
  Eb: 'D#',
  Fb: 'E',
  Gb: 'F#',
  Ab: 'G#',
  Bb: 'A#',
  Cb: 'B',
};
const SHARP_TO_FLAT: Record<string, string> = {
  'C#': 'Db',
  'D#': 'Eb',
  'F#': 'Gb',
  'G#': 'Ab',
  'A#': 'Bb',
};

export interface ChordSegment {
  chord: string | null;
  lyric: string;
}

export function isChordToken(token: string): boolean {
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > 14) return false;
  return CHORD_REGEX.test(trimmed);
}

function transposeRoot(note: string, semitones: number, preferFlats: boolean): string {
  const normalized = FLAT_TO_SHARP[note] || note;
  const idx = NOTES_SHARP.indexOf(normalized);
  if (idx === -1) return note;
  const shifted = NOTES_SHARP[(idx + semitones + 120) % 12];
  return preferFlats ? SHARP_TO_FLAT[shifted] || shifted : shifted;
}

export function transposeChord(chord: string, semitones: number): string {
  if (semitones === 0) return chord;
  const match = chord.trim().match(CHORD_REGEX);
  if (!match) return chord;

  const [, letter, accidental, quality = '', ext = '', mods = '', , bass] = match;
  const originalRoot = `${letter}${accidental}`;
  const preferFlats = accidental === 'b';
  const nextRoot = transposeRoot(originalRoot, semitones, preferFlats);
  const nextBass = bass ? `/${transposeRoot(bass, semitones, preferFlats)}` : '';
  return `${nextRoot}${quality}${ext}${mods}${nextBass}`;
}

export function parseChordProLine(line: string, transpose = 0): {
  hasChords: boolean;
  segments: ChordSegment[];
} {
  const tokenPattern = /\[([^\]]+)\]/g;
  const segments: ChordSegment[] = [];
  let hasChords = false;
  let lastIndex = 0;
  let pendingChord: string | null = null;

  let match: RegExpExecArray | null;
  while ((match = tokenPattern.exec(line)) !== null) {
    const token = match[1];
    if (!isChordToken(token)) {
      continue;
    }

    const beforeText = line.slice(lastIndex, match.index);
    if (beforeText || pendingChord !== null) {
      segments.push({ chord: pendingChord, lyric: beforeText });
    }
    pendingChord = transposeChord(token.trim(), transpose);
    hasChords = true;
    lastIndex = match.index + match[0].length;
  }

  if (!hasChords) {
    return { hasChords: false, segments: [{ chord: null, lyric: line }] };
  }

  const tailText = line.slice(lastIndex);
  segments.push({ chord: pendingChord, lyric: tailText });
  return { hasChords: true, segments };
}

export function stripChords(content: string): string {
  return content.replace(/\[([^\]]+)\]/g, (full, inner: string) =>
    isChordToken(inner) ? '' : full
  );
}

export function contentHasChords(content: string): boolean {
  const matches = content.match(/\[([^\]]+)\]/g);
  if (!matches) return false;
  return matches.some((m) => isChordToken(m.slice(1, -1)));
}
