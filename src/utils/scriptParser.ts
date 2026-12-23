import { PromptDocument, ScriptLine } from '../types';
import { isChordToken, stripChords } from './chordPro';

const SECTION_PATTERN = /^\[(.+)\]$/;

export function parseScriptLines(content: string): ScriptLine[] {
  const rawLines = content.replace(/\r\n/g, '\n').split('\n');
  return rawLines.map((line, index) => {
    const trimmed = line.trim();
    const isEmpty = trimmed.length === 0;
    const sectionMatch = !isEmpty ? trimmed.match(SECTION_PATTERN) : null;
    const isSection = Boolean(sectionMatch && !isChordToken(sectionMatch[1]));
    return {
      index,
      text: isSection && sectionMatch ? sectionMatch[1] : line,
      isSection,
      isEmpty,
    };
  });
}

export function getReadableLineIndices(lines: ScriptLine[]): number[] {
  return lines.filter((l) => !l.isEmpty && !l.isSection).map((l) => l.index);
}

export function countWords(content: string): number {
  const cleaned = stripChords(content).replace(/\[[^\]]+\]/g, ' ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).length;
}

export function estimateReadingTime(content: string, wordsPerMinute = 135): string {
  const words = countWords(content);
  if (words === 0) return '0 min';
  const totalSeconds = Math.max(10, Math.round((words / wordsPerMinute) * 60));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  if (mins === 0) return `${secs} s`;
  if (secs === 0) return `${mins} min`;
  return `${mins} min ${String(secs).padStart(2, '0')} s`;
}

export function estimateDocSeconds(doc: PromptDocument): number {
  if (doc.kind === 'guitarpro') return 210; // ~3 min 30 estimate for a tab
  if (doc.kind === 'partition') {
    const pages = Math.max(1, doc.pageCount || 1);
    return pages * 75;
  }
  const words = countWords(doc.content);
  if (words === 0) return 0;
  return Math.max(15, Math.round((words / 135) * 60));
}

export function formatDurationTotal(totalSeconds: number): string {
  if (totalSeconds <= 0) return '0 min';
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.round((totalSeconds % 3600) / 60);
  if (hours > 0) return `${hours} h ${String(mins).padStart(2, '0')}`;
  if (mins === 0) return '< 1 min';
  return `~${mins} min`;
}
