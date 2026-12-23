import { stripChords } from './chordPro';

export interface MusicAIExportData {
  title: string;
  stylePrompt: string;
  lyrics: string;
  combined: string;
}

const SECTION_MAP: Array<[RegExp, string]> = [
  [/^intro(?:duction)?$/i, 'Intro'],
  [/^couplet\s*(\d*)$/i, 'Verse'],
  [/^pr[ée][-\s]*refrain\s*(\d*)$/i, 'Pre-Chorus'],
  [/^refrain\s*(\d*)$/i, 'Chorus'],
  [/^pont\s*(\d*)$/i, 'Bridge'],
  [/^solo\s*(\d*)$/i, 'Instrumental Solo'],
  [/^interlude\s*(\d*)$/i, 'Interlude'],
  [/^outro(?:duction)?$/i, 'Outro'],
  [/^conclusion$/i, 'Outro'],
  [/^final(?:e)?$/i, 'Outro'],
];

function convertSectionTag(rawTag: string): string {
  const cleaned = rawTag.trim();
  for (const [regex, english] of SECTION_MAP) {
    const match = cleaned.match(regex);
    if (match) {
      const num = match[1] ? ` ${match[1]}` : '';
      return `[${english}${num}]`;
    }
  }
  return `[${cleaned}]`;
}

export function formatForMusicAI(params: {
  title: string;
  author?: string;
  bpm?: number;
  content: string;
  styleHint?: string;
}): MusicAIExportData {
  const clean = stripChords(params.content || '');
  const lines = clean.split(/\r?\n/);

  const formattedLines = lines.map((line) => {
    const trimmed = line.trim();
    const sectionMatch = trimmed.match(/^\[([^\]]+)\]$/);
    if (sectionMatch) {
      return convertSectionTag(sectionMatch[1]);
    }
    return line.replace(/[ \t]{2,}/g, ' ').trimEnd();
  });

  const lyrics = formattedLines
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();

  const styleParts: string[] = [];
  const baseStyle = (params.styleHint || params.author || '').trim();
  if (baseStyle) styleParts.push(baseStyle);
  else styleParts.push('Chanson française, warm melodic vocals');
  if (params.bpm && params.bpm >= 40 && params.bpm <= 220) {
    styleParts.push(`${Math.round(params.bpm)} BPM`);
  }
  styleParts.push('clear French vocals, studio quality');

  const stylePrompt = styleParts.join(', ');
  const combined = `Title: ${params.title || 'Sans titre'}\nStyle: ${stylePrompt}\n\n${lyrics}`;

  return {
    title: params.title || 'Sans titre',
    stylePrompt,
    lyrics,
    combined,
  };
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fallback below
    }
  }
  if (typeof document === 'undefined') return false;
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}
