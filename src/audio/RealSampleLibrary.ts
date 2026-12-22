import { INSTRUMENT_META, type InstrumentId, type ScoreNote } from '../types/orchestra';

export type AudioLibraryMode = 'hybrid' | 'fluidr3' | 'tonejs' | 'synth';

export interface SampleLibraryStatus {
  mode: AudioLibraryMode;
  loadedCount: number;
  totalInstruments: number;
  isLoading: boolean;
}

const NOTE_NAMES_FLAT: Record<string, number> = {
  C: 0, Db: 1, 'C#': 1, Cs: 1, D: 2, Eb: 3, 'D#': 3, Ds: 3, E: 4, F: 5,
  Gb: 6, 'F#': 6, Fs: 6, G: 7, Ab: 8, 'G#': 8, Gs: 8, A: 9, Bb: 10, 'A#': 10, As: 10, B: 11,
};

function noteNameToMidi(name: string): number | null {
  const m = name.match(/^([A-G][b#s]?)(-?\d)$/);
  if (!m) return null;
  const semi = NOTE_NAMES_FLAT[m[1]];
  if (semi === undefined) return null;
  return (parseInt(m[2], 10) + 1) * 12 + semi;
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 16));
}

async function fetchWithTimeout(url: string, timeoutMs = 6500): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { signal: controller.signal });
  } finally {
    window.clearTimeout(timer);
  }
}

/** GitHub library 1: gleitz/midi-js-soundfonts (FluidR3_GM) via jsDelivr CDN */
const FLUIDR3_BASE = 'https://cdn.jsdelivr.net/gh/gleitz/midi-js-soundfonts@master/FluidR3_GM';
const FLUIDR3_MAP: Partial<Record<InstrumentId, string>> = {
  violin1: 'violin',
  violin2: 'violin',
  viola: 'viola',
  cello: 'cello',
  bass: 'contrabass',
  flute: 'flute',
  oboe: 'oboe',
  clarinet: 'clarinet',
  bassoon: 'bassoon',
  horn: 'french_horn',
  trumpet: 'trumpet',
  trombone: 'trombone',
  tuba: 'tuba',
  timpani: 'timpani',
  tubularBells: 'tubular_bells',
  harp: 'orchestral_harp',
  piano: 'acoustic_grand_piano',
};

/** GitHub library 2: nbrosowsky/tonejs-instruments via jsDelivr CDN (exact verified filenames) */
const TONEJS_BASE = 'https://cdn.jsdelivr.net/gh/nbrosowsky/tonejs-instruments@master/samples';
const TONEJS_SAMPLES: Partial<Record<InstrumentId, { dir: string; notes: string[] }>> = {
  violin1: { dir: 'violin', notes: ['A3', 'C4', 'E4', 'A5'] },
  violin2: { dir: 'violin', notes: ['A3', 'C4', 'E4', 'A5'] },
  cello: { dir: 'cello', notes: ['Ds2', 'Cs3', 'E3', 'A4'] },
  bass: { dir: 'contrabass', notes: ['C2', 'Fs2', 'A2', 'E3'] },
  flute: { dir: 'flute', notes: ['C4', 'E4', 'C5', 'C6'] },
  clarinet: { dir: 'clarinet', notes: ['F3', 'D4', 'D5', 'F5'] },
  bassoon: { dir: 'bassoon', notes: ['G2', 'C3', 'G3', 'C4'] },
  horn: { dir: 'french-horn', notes: ['G2', 'D3', 'F3', 'D5'] },
  trumpet: { dir: 'trumpet', notes: ['F3', 'F4', 'D5', 'C6'] },
  trombone: { dir: 'trombone', notes: ['F2', 'Ds3', 'C4', 'F4'] },
  tuba: { dir: 'tuba', notes: ['Ds2', 'F2', 'As2', 'D3'] },
  harp: { dir: 'harp', notes: ['A2', 'E3', 'F4', 'C5'] },
  piano: { dir: 'piano', notes: ['C3', 'C4', 'G4', 'C5'] },
};

const ALL_SAMPLED_INSTRUMENTS: InstrumentId[] = [
  'violin1', 'violin2', 'viola', 'cello', 'bass',
  'flute', 'oboe', 'clarinet', 'bassoon',
  'horn', 'trumpet', 'trombone', 'tuba',
  'timpani', 'tubularBells', 'harp', 'piano',
];

interface SampleEntry {
  midi: number;
  buffer: AudioBuffer;
}

/**
 * Throttled dual-GitHub sampled instrument bank supporting:
 * - nbrosowsky/tonejs-instruments (studio multi-samples)
 * - gleitz/midi-js-soundfonts FluidR3_GM (full General MIDI orchestra)
 * Strictly loads ONLY the instruments requested by the active piece with timeouts,
 * cancellation, and main-thread yields so the browser NEVER freezes.
 */
export class RealSampleLibrary {
  private fluidBuffers = new Map<string, SampleEntry[]>();
  private toneBuffers = new Map<string, SampleEntry[]>();
  private failed = new Set<string>();
  private isPreloading = false;
  private mode: AudioLibraryMode = 'hybrid';
  private onStatusChange?: (status: SampleLibraryStatus) => void;
  private activeCtx: AudioContext | null = null;
  private loadGeneration = 0;

  public setStatusListener(cb: (status: SampleLibraryStatus) => void) {
    this.onStatusChange = cb;
    this.emitStatus();
  }

  public getMode(): AudioLibraryMode {
    return this.mode;
  }

  public setMode(mode: AudioLibraryMode, ctx: AudioContext | null) {
    this.mode = mode;
    this.loadGeneration += 1;
    if (ctx) this.activeCtx = ctx;
    this.isPreloading = false;
    this.emitStatus();
  }

  public cancelPending() {
    this.loadGeneration += 1;
    this.isPreloading = false;
    this.emitStatus();
  }

  private countLoaded(): number {
    let n = 0;
    for (const id of ALL_SAMPLED_INSTRUMENTS) {
      if (this.getBuffersFor(id).length > 0) n++;
    }
    return n;
  }

  private emitStatus() {
    this.onStatusChange?.({
      mode: this.mode,
      loadedCount: this.mode === 'synth' ? 0 : this.countLoaded(),
      totalInstruments: ALL_SAMPLED_INSTRUMENTS.length,
      isLoading: this.isPreloading,
    });
  }

  private getSourceKey(id: InstrumentId): { kind: 'tone' | 'fluid'; key: string } | null {
    if (this.mode === 'synth') return null;
    const toneSpec = TONEJS_SAMPLES[id];
    const fluidKey = FLUIDR3_MAP[id];
    if (this.mode === 'tonejs') {
      return toneSpec ? { kind: 'tone', key: toneSpec.dir } : null;
    }
    if (this.mode === 'fluidr3') {
      return fluidKey ? { kind: 'fluid', key: fluidKey } : null;
    }
    if (toneSpec) return { kind: 'tone', key: toneSpec.dir };
    if (fluidKey) return { kind: 'fluid', key: fluidKey };
    return null;
  }

  public isInstrumentSettled(id: InstrumentId): boolean {
    const src = this.getSourceKey(id);
    if (!src) return true;
    const failKey = `${src.kind}:${src.key}`;
    if (this.failed.has(failKey)) return true;
    return src.kind === 'tone'
      ? this.toneBuffers.has(src.key)
      : this.fluidBuffers.has(src.key);
  }

  public areInstrumentsReady(instruments: InstrumentId[]): boolean {
    if (this.mode === 'synth') return true;
    const unique = Array.from(new Set(instruments));
    return unique.every((id) => this.isInstrumentSettled(id));
  }

  private getBuffersFor(id: InstrumentId): SampleEntry[] {
    if (this.mode === 'synth') return [];
    const toneSpec = TONEJS_SAMPLES[id];
    const fluidKey = FLUIDR3_MAP[id];

    if (this.mode === 'tonejs') {
      return toneSpec ? (this.toneBuffers.get(toneSpec.dir) ?? []) : [];
    }
    if (this.mode === 'fluidr3') {
      return fluidKey ? (this.fluidBuffers.get(fluidKey) ?? []) : [];
    }
    const tBuf = toneSpec ? this.toneBuffers.get(toneSpec.dir) : undefined;
    if (tBuf && tBuf.length > 0) return tBuf;
    return fluidKey ? (this.fluidBuffers.get(fluidKey) ?? []) : [];
  }

  /**
   * Loads ONLY the unique instruments used by the active piece sequentially,
   * reporting progress after each instrument so playback waits until ready.
   * Returns true if completed for this request, false if superseded/cancelled.
   */
  public async preloadForPiece(
    ctx: AudioContext,
    instruments: InstrumentId[],
    onProgress?: (loaded: number, total: number, instrumentLabel: string) => void,
  ): Promise<boolean> {
    if (this.mode === 'synth') {
      onProgress?.(1, 1, 'Sintesi locale pronta');
      return true;
    }

    this.activeCtx = ctx;
    const gen = ++this.loadGeneration;
    const needed = Array.from(new Set(instruments)).filter((id) => this.getSourceKey(id) !== null);
    const total = Math.max(1, needed.length);

    if (needed.length === 0) {
      onProgress?.(1, 1, 'Suoni pronti');
      return true;
    }

    this.isPreloading = true;
    this.emitStatus();

    try {
      for (let i = 0; i < needed.length; i++) {
        if (gen !== this.loadGeneration || this.activeCtx !== ctx || this.getMode() === 'synth') {
          return false;
        }
        const id = needed[i];
        const label = INSTRUMENT_META[id]?.label ?? id;
        onProgress?.(i, total, `Caricamento ${label} (${i + 1}/${total})...`);

        const src = this.getSourceKey(id);
        if (src && !this.isInstrumentSettled(id)) {
          if (src.kind === 'tone') {
            const spec = TONEJS_SAMPLES[id];
            if (spec) {
              await this.loadToneJsInstrument(ctx, spec.dir, spec.notes, gen);
            }
          } else {
            await this.loadFluidInstrument(ctx, src.key, gen);
          }
          await yieldToMainThread();
        }
      }

      if (gen !== this.loadGeneration) return false;
      onProgress?.(total, total, 'Orchestra pronta');
      return true;
    } finally {
      if (gen === this.loadGeneration) {
        this.isPreloading = false;
        this.emitStatus();
      }
    }
  }

  private async loadToneJsInstrument(
    ctx: AudioContext,
    dir: string,
    notes: string[],
    gen: number,
  ): Promise<void> {
    const key = `tone:${dir}`;
    if (this.toneBuffers.has(dir) || this.failed.has(key)) return;
    const entries: SampleEntry[] = [];

    try {
      for (const noteName of notes) {
        if (this.getMode() === 'synth' || this.activeCtx !== ctx || gen !== this.loadGeneration) return;
        const midi = noteNameToMidi(noteName);
        if (midi === null) continue;
        const url = `${TONEJS_BASE}/${dir}/${noteName}.mp3`;
        const res = await fetchWithTimeout(url, 6500);
        if (!res.ok) continue;
        const arr = await res.arrayBuffer();
        if (gen !== this.loadGeneration) return;
        const buf = await ctx.decodeAudioData(arr);
        entries.push({ midi, buffer: buf });
        await yieldToMainThread();
      }
      if (gen !== this.loadGeneration) return;
      if (entries.length > 0) {
        entries.sort((a, b) => a.midi - b.midi);
        this.toneBuffers.set(dir, entries);
        this.emitStatus();
      } else {
        this.failed.add(key);
      }
    } catch {
      this.failed.add(key);
    }
  }

  private async loadFluidInstrument(ctx: AudioContext, sfName: string, gen: number): Promise<void> {
    const key = `fluid:${sfName}`;
    if (this.fluidBuffers.has(sfName) || this.failed.has(key)) return;
    const entries: SampleEntry[] = [];

    try {
      const res = await fetchWithTimeout(`${FLUIDR3_BASE}/${sfName}-mp3.js`, 7500);
      if (!res.ok) {
        this.failed.add(key);
        return;
      }
      const text = await res.text();
      if (gen !== this.loadGeneration) return;
      await yieldToMainThread();
      const match = text.match(/MIDI\.Soundfont\.\w+\s*=\s*(\{[\s\S]*\})\s*;?\s*$/);
      if (!match) {
        this.failed.add(key);
        return;
      }
      const map = JSON.parse(match[1].replace(/,\s*\}/g, '}')) as Record<string, string>;

      // Pick ~4 evenly spaced reference pitches across octaves for fast low-CPU decoding
      const targetMidis = [36, 48, 60, 72, 84];
      const available: Array<{ midi: number; dataUrl: string }> = [];
      Object.entries(map).forEach(([noteName, dataUrl]) => {
        const midi = noteNameToMidi(noteName);
        if (midi !== null) available.push({ midi, dataUrl });
      });

      const picked = new Map<number, string>();
      for (const tm of targetMidis) {
        let best: { midi: number; dataUrl: string } | null = null;
        let bestDist = 999;
        for (const cand of available) {
          const d = Math.abs(cand.midi - tm);
          if (d < bestDist) {
            bestDist = d;
            best = cand;
          }
        }
        if (best && bestDist <= 6 && !picked.has(best.midi)) {
          picked.set(best.midi, best.dataUrl);
        }
      }

      for (const [midi, dataUrl] of picked.entries()) {
        if (this.getMode() === 'synth' || this.activeCtx !== ctx || gen !== this.loadGeneration) return;
        const b64 = dataUrl.split(',')[1];
        if (!b64) continue;
        const bin = atob(b64);
        const bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        const buf = await ctx.decodeAudioData(bytes.buffer);
        entries.push({ midi, buffer: buf });
        await yieldToMainThread();
      }

      if (gen !== this.loadGeneration) return;
      if (entries.length > 0) {
        entries.sort((a, b) => a.midi - b.midi);
        this.fluidBuffers.set(sfName, entries);
        this.emitStatus();
      } else {
        this.failed.add(key);
      }
    } catch {
      this.failed.add(key);
    }
  }

  /**
   * Attempts to play a note using a real decoded sample buffer.
   * Returns true if handled by a real sample, false to trigger synth fallback.
   */
  public triggerNote(
    ctx: AudioContext,
    dest: AudioNode,
    note: ScoreNote,
    startTime: number,
    durationSec: number,
    baseGain: number,
  ): boolean {
    const entries = this.getBuffersFor(note.instrument);
    if (entries.length === 0) return false;

    let best = entries[0];
    let bestDist = Math.abs(entries[0].midi - note.midi);
    for (let i = 1; i < entries.length; i++) {
      const d = Math.abs(entries[i].midi - note.midi);
      if (d < bestDist) {
        best = entries[i];
        bestDist = d;
      }
    }

    const src = ctx.createBufferSource();
    src.buffer = best.buffer;
    src.playbackRate.value = Math.pow(2, (note.midi - best.midi) / 12);

    const env = ctx.createGain();
    const peak = Math.max(0.05, Math.min(0.95, note.velocity * baseGain * 0.85));
    const attack = note.instrument === 'piano' || note.instrument === 'harp' || note.instrument === 'timpani' ? 0.008 : 0.028;
    const release = note.instrument === 'harp' || note.instrument === 'tubularBells' ? 0.5 : 0.18;
    const stopAt = startTime + Math.min(3.5, Math.max(0.09, durationSec)) + release;

    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peak, startTime + attack);
    env.gain.setValueAtTime(peak * 0.86, startTime + Math.max(attack + 0.02, Math.min(3.2, durationSec * 0.82)));
    env.gain.exponentialRampToValueAtTime(0.0001, stopAt);

    src.connect(env);
    env.connect(dest);
    src.onended = () => {
      try {
        src.disconnect();
        env.disconnect();
      } catch {
        // already disconnected
      }
    };

    try {
      src.start(startTime);
      src.stop(stopAt + 0.02);
      return true;
    } catch {
      return false;
    }
  }
}
