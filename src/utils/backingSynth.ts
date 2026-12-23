import { isChordToken, transposeChord } from './chordPro';

export type BackingStyle = 'acoustic' | 'piano' | 'pop' | 'pad';

export interface ProgressionStep {
  chord: string;
  lineIndex: number;
}

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  Fb: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
  Cb: 11,
};

const DEFAULT_PROGRESSIONS: Record<'major' | 'minor', string[]> = {
  major: ['C', 'G', 'Am', 'F'],
  minor: ['Am', 'F', 'C', 'G'],
};

export function extractChordProgression(
  content: string,
  transpose = 0
): ProgressionStep[] {
  const lines = (content || '').split(/\r?\n/);
  const steps: ProgressionStep[] = [];
  const tokenPattern = /\[([^\]]+)\]/g;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    let match: RegExpExecArray | null;
    tokenPattern.lastIndex = 0;
    while ((match = tokenPattern.exec(line)) !== null) {
      const token = match[1].trim();
      if (!isChordToken(token)) continue;
      steps.push({
        chord: transposeChord(token, transpose),
        lineIndex: i,
      });
    }
  }
  return steps;
}

export function getEffectiveProgression(
  content: string,
  transpose = 0,
  fallbackMood: 'major' | 'minor' = 'major'
): { steps: ProgressionStep[]; isFallback: boolean } {
  const extracted = extractChordProgression(content, transpose);
  if (extracted.length > 0) {
    return { steps: extracted, isFallback: false };
  }
  const fallback = DEFAULT_PROGRESSIONS[fallbackMood].map((chord) => ({
    chord: transposeChord(chord, transpose),
    lineIndex: 0,
  }));
  return { steps: fallback, isFallback: true };
}

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function parseChordMidi(chordStr: string): { bass: number; notes: number[] } {
  const match = chordStr
    .trim()
    .match(
      /^([A-G][#b]?)(m|maj|min|dim|aug|sus|add|M)?(\d{0,2})((?:[#b](?:5|9|11|13)|maj7|add9|sus2|sus4)*)(\/([A-G][#b]?))?$/
    );

  if (!match) {
    return { bass: 48, notes: [60, 64, 67] }; // C major fallback
  }

  const [, rootStr, quality = '', ext = '', mods = '', , bassStr] = match;
  const rootSemitone = NOTE_SEMITONES[rootStr] ?? 0;
  const bassSemitone = bassStr ? (NOTE_SEMITONES[bassStr] ?? rootSemitone) : rootSemitone;

  let intervals = [0, 4, 7];
  if (quality === 'm' || quality === 'min') {
    intervals = [0, 3, 7];
  } else if (quality === 'dim') {
    intervals = [0, 3, 6];
  } else if (quality === 'aug') {
    intervals = [0, 4, 8];
  } else if (quality === 'sus' && ext === '2') {
    intervals = [0, 2, 7];
  } else if (quality === 'sus' && ext === '4') {
    intervals = [0, 5, 7];
  } else if (quality === 'sus') {
    intervals = [0, 5, 7];
  }

  if (mods.includes('sus2')) intervals = [0, 2, 7];
  else if (mods.includes('sus4')) intervals = [0, 5, 7];

  if (ext === '7') {
    if (quality === 'maj' || quality === 'M' || mods.includes('maj7')) intervals.push(11);
    else if (quality === 'dim') intervals.push(9);
    else intervals.push(10);
  } else if (ext === '6') {
    intervals.push(9);
  } else if (ext === '9' || quality === 'add' || mods.includes('add9')) {
    if (ext === '9' && quality !== 'add') intervals.push(10);
    intervals.push(14);
  }

  const baseOctave = 60; // C4
  const notes = intervals.map((semi) => {
    let midi = baseOctave + rootSemitone + semi;
    while (midi > 74) midi -= 12;
    return midi;
  });

  // Low bass note around C2-B2 (36..47) or C3
  let bass = 36 + bassSemitone;
  if (bass < 38) bass += 12;

  return { bass, notes: Array.from(new Set(notes)).sort((a, b) => a - b) };
}

export class BackingTrackEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private timerId: number | null = null;

  private isRunning = false;
  private stepIndex = 0; // quarter-note / eighth-note sub-beat inside bar
  private chordIndex = 0;
  private bpm = 96;
  private style: BackingStyle = 'acoustic';
  private volume = 0.45;
  private muted = false;
  private progression: ProgressionStep[] = [];
  private onChordChange?: (index: number, current: string, next: string) => void;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      const compressor = this.ctx.createDynamicsCompressor();
      compressor.threshold.value = -16;
      compressor.ratio.value = 3;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 3600;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volume;

      this.masterGain.connect(filter);
      filter.connect(compressor);
      compressor.connect(this.ctx.destination);

      // Pre-compute short noise buffer for soft percussion
      const sr = this.ctx.sampleRate;
      const len = Math.floor(sr * 0.2);
      const buf = this.ctx.createBuffer(1, len, sr);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public configure(opts: {
    progression: ProgressionStep[];
    bpm: number;
    style: BackingStyle;
    volume: number;
    muted: boolean;
    onChordChange?: (index: number, current: string, next: string) => void;
  }): void {
    const bpmChanged = Math.abs(this.bpm - opts.bpm) > 0.5;
    this.progression = opts.progression.length > 0 ? opts.progression : [{ chord: 'C', lineIndex: 0 }];
    this.bpm = Math.max(40, Math.min(220, opts.bpm || 96));
    this.style = opts.style;
    this.volume = Math.max(0, Math.min(1, opts.volume));
    this.muted = opts.muted;
    this.onChordChange = opts.onChordChange;

    if (this.chordIndex >= this.progression.length) {
      this.chordIndex = 0;
    }

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.volume,
        this.ctx.currentTime,
        0.04
      );
    }

    if (this.isRunning && bpmChanged) {
      this.restartTimer();
    }
  }

  public reset(): void {
    this.chordIndex = 0;
    this.stepIndex = 0;
    this.notifyChord();
  }

  public jumpToChord(index: number): void {
    if (this.progression.length === 0) return;
    this.chordIndex = ((index % this.progression.length) + this.progression.length) % this.progression.length;
    this.stepIndex = 0;
    this.notifyChord();
  }

  public start(): void {
    if (this.isRunning) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.isRunning = true;
    this.tick();
    this.restartTimer();
  }

  public stop(): void {
    this.isRunning = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public dispose(): void {
    this.stop();
    if (this.ctx) {
      void this.ctx.close().catch(() => {});
      this.ctx = null;
      this.masterGain = null;
      this.noiseBuffer = null;
    }
  }

  private restartTimer(): void {
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    // 8 eighth-note steps per 4/4 bar
    const eighthMs = (60 / this.bpm / 2) * 1000;
    this.timerId = window.setInterval(() => this.tick(), Math.max(100, eighthMs));
  }

  private notifyChord(): void {
    if (!this.onChordChange || this.progression.length === 0) return;
    const current = this.progression[this.chordIndex]?.chord || 'C';
    const next = this.progression[(this.chordIndex + 1) % this.progression.length]?.chord || current;
    this.onChordChange(this.chordIndex, current, next);
  }

  private tick(): void {
    if (!this.isRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + 0.015;
    const barStep = this.stepIndex % 8; // 0..7 eighth notes
    const eighthDur = 60 / this.bpm / 2;

    if (barStep === 0) {
      this.notifyChord();
    }

    const chordName = this.progression[this.chordIndex]?.chord || 'C';
    const { bass, notes } = parseChordMidi(chordName);

    if (this.style === 'acoustic') {
      if (barStep === 0) this.playBass(ctx, now, bass, eighthDur * 3.8, 0.34);
      if (barStep === 4) this.playBass(ctx, now, bass + (barStep === 4 ? 7 : 0), eighthDur * 3.4, 0.24);
      // Warm fingerpicking arpeggio
      const arpNote = notes[barStep % notes.length];
      this.playPluck(ctx, now, arpNote, eighthDur * 2.2, barStep === 0 ? 0.22 : 0.14);
      if (barStep === 0 || barStep === 4) {
        this.playStrum(ctx, now, notes, eighthDur * 1.9, 0.09);
      }
      if (barStep === 2 || barStep === 6) {
        this.playShaker(ctx, now, 0.06);
      }
    } else if (this.style === 'piano') {
      if (barStep === 0) {
        this.playBass(ctx, now, bass, eighthDur * 7.2, 0.3);
        this.playKeys(ctx, now, notes, eighthDur * 3.8, 0.16);
      } else if (barStep === 4) {
        this.playKeys(ctx, now, notes, eighthDur * 3.6, 0.13);
      } else if (barStep === 2 || barStep === 6) {
        this.playKeys(ctx, now, [notes[notes.length - 1]], eighthDur * 1.5, 0.07);
      }
      if (barStep % 2 === 0) {
        this.playShaker(ctx, now, barStep === 0 ? 0.05 : 0.03);
      }
    } else if (this.style === 'pop') {
      // Punchy pop/rock groove
      if (barStep === 0 || barStep === 4) {
        this.playKick(ctx, now, 0.42);
      }
      if (barStep === 2 || barStep === 6) {
        this.playSnare(ctx, now, 0.14);
      }
      this.playHiHat(ctx, now, barStep % 2 === 0 ? 0.07 : 0.04);

      if (barStep % 2 === 0) {
        this.playBass(ctx, now, bass, eighthDur * 1.6, barStep === 0 ? 0.34 : 0.25);
        this.playStrum(ctx, now, notes, eighthDur * 1.4, barStep === 0 ? 0.12 : 0.09);
      }
    } else {
      // Soft atmospheric pad for ballads & spoken poetry
      if (barStep === 0) {
        this.playBass(ctx, now, bass, eighthDur * 7.8, 0.26);
        this.playPad(ctx, now, notes, eighthDur * 7.8, 0.14);
      }
    }

    this.stepIndex += 1;
    if (this.stepIndex % 8 === 0) {
      this.chordIndex = (this.chordIndex + 1) % this.progression.length;
    }
  }

  private playBass(ctx: AudioContext, t: number, midi: number, dur: number, amp: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private playPluck(ctx: AudioContext, t: number, midi: number, dur: number, amp: number): void {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(midiToFreq(midi), t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, t);
    filter.frequency.exponentialRampToValueAtTime(650, t + dur);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  private playStrum(ctx: AudioContext, t: number, notes: number[], dur: number, amp: number): void {
    notes.forEach((midi, idx) => {
      const start = t + idx * 0.018;
      this.playPluck(ctx, start, midi, dur, amp / Math.sqrt(notes.length));
    });
  }

  private playKeys(ctx: AudioContext, t: number, notes: number[], dur: number, amp: number): void {
    const perNote = amp / Math.sqrt(notes.length);
    notes.forEach((midi) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);

      const overtone = ctx.createOscillator();
      const ovGain = ctx.createGain();
      overtone.type = 'triangle';
      overtone.frequency.setValueAtTime(midiToFreq(midi) * 2, t);
      ovGain.gain.setValueAtTime(0.18, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(perNote, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

      osc.connect(gain);
      overtone.connect(ovGain);
      ovGain.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      overtone.start(t);
      osc.stop(t + dur + 0.03);
      overtone.stop(t + dur + 0.03);
    });
  }

  private playPad(ctx: AudioContext, t: number, notes: number[], dur: number, amp: number): void {
    const perNote = amp / Math.sqrt(notes.length);
    notes.forEach((midi, idx) => {
      const osc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(midiToFreq(midi), t);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, t);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(900, t);

      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(perNote, t + 0.35);
      gain.gain.setValueAtTime(perNote * 0.85, t + dur * 0.72);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain!);
      osc.start(t);
      osc.stop(t + dur + 0.3);
    });
  }

  private playKick(ctx: AudioContext, t: number, amp: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(135, t);
    osc.frequency.exponentialRampToValueAtTime(42, t + 0.14);

    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);

    osc.connect(gain);
    gain.connect(this.masterGain!);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  private playSnare(ctx: AudioContext, t: number, amp: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(t);
    src.stop(t + 0.14);
  }

  private playHiHat(ctx: AudioContext, t: number, amp: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6500;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.045);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(t);
    src.stop(t + 0.06);
  }

  private playShaker(ctx: AudioContext, t: number, amp: number): void {
    if (!this.noiseBuffer) return;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 5000;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.075);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain!);
    src.start(t);
    src.stop(t + 0.09);
  }
}
