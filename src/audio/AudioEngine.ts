import {
  INSTRUMENT_META,
  STAGE_INSTRUMENTS,
  type InstrumentId,
  type ScoreNote,
  type SectionFamily,
} from '../types/orchestra';
import {
  createConcertHallImpulse,
  playMetronomeClick,
  triggerInstrumentVoice,
} from './InstrumentVoices';
import {
  RealSampleLibrary,
  type AudioLibraryMode,
  type SampleLibraryStatus,
} from './RealSampleLibrary';

/**
 * Web Audio orchestrator managing the master bus, warm concert-hall convolution reverb,
 * compressor/limiter, per-section mixer faders, stereo stage panning, and cue boost.
 */
export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sectionGains: Record<SectionFamily, GainNode> | null = null;
  private instrumentPanners: Record<InstrumentId, StereoPannerNode> | null = null;
  private reverbNode: ConvolverNode | null = null;
  private dryGain: GainNode | null = null;
  private wetGain: GainNode | null = null;
  private metronomeGain: GainNode | null = null;
  private samples = new RealSampleLibrary();
  private activeVoiceEndTimes: number[] = [];
  private readonly maxActiveVoices = 26;
  private lastInstrumentTime = new Map<InstrumentId, number>();

  public setSampleStatusListener(cb: (status: SampleLibraryStatus) => void) {
    this.samples.setStatusListener(cb);
  }

  public setAudioLibraryMode(mode: AudioLibraryMode) {
    this.samples.setMode(mode, this.ctx);
  }

  public getAudioLibraryMode(): AudioLibraryMode {
    return this.samples.getMode();
  }

  public areInstrumentsReady(instruments: InstrumentId[]): boolean {
    return this.samples.areInstrumentsReady(instruments);
  }

  public cancelPreload() {
    this.samples.cancelPending();
  }

  public async preloadInstrumentsForPiece(
    instruments: InstrumentId[],
    onProgress?: (loaded: number, total: number, instrumentLabel: string) => void,
  ): Promise<boolean> {
    const ctx = this.ensureContext();
    return this.samples.preloadForPiece(ctx, instruments, onProgress);
  }

  public ensureContext(): AudioContext {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.buildGraph(this.ctx);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public getCurrentTime(): number {
    return this.ctx ? this.ctx.currentTime : 0;
  }

  public isReady(): boolean {
    return this.ctx !== null && this.ctx.state === 'running';
  }

  private buildGraph(ctx: AudioContext) {
    // Master safety compressor so full-orchestra ff climaxes never clip
    const compressor = ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 4;
    compressor.attack.value = 0.008;
    compressor.release.value = 0.16;

    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0.85;

    // Dry / Concert-Hall Reverb blend
    this.dryGain = ctx.createGain();
    this.dryGain.gain.value = 0.72;

    this.wetGain = ctx.createGain();
    this.wetGain.gain.value = 0.36;

    this.reverbNode = ctx.createConvolver();
    this.reverbNode.buffer = createConcertHallImpulse(ctx, 2.6, 2.7);

    this.dryGain.connect(this.masterGain);
    this.reverbNode.connect(this.wetGain);
    this.wetGain.connect(this.masterGain);

    this.masterGain.connect(compressor);
    compressor.connect(ctx.destination);

    // Direct metronome bypasses reverb so woodblock ticks stay razor sharp
    this.metronomeGain = ctx.createGain();
    this.metronomeGain.gain.value = 0.6;
    this.metronomeGain.connect(ctx.destination);

    // Per-family mixer busses
    const families: SectionFamily[] = ['strings', 'woodwinds', 'brass', 'percussion', 'additional'];
    const sectionGains = {} as Record<SectionFamily, GainNode>;
    for (const fam of families) {
      const g = ctx.createGain();
      g.gain.value = 0.82;
      g.connect(this.dryGain);
      g.connect(this.reverbNode);
      sectionGains[fam] = g;
    }
    this.sectionGains = sectionGains;

    // Per-instrument spatial stereo panning matching physical stage seating
    const panners = {} as Record<InstrumentId, StereoPannerNode>;
    (Object.keys(INSTRUMENT_META) as InstrumentId[]).forEach((id) => {
      const meta = INSTRUMENT_META[id];
      const panner = ctx.createStereoPanner();
      panner.pan.value = meta.pan;
      panner.connect(sectionGains[meta.family]);
      panners[id] = panner;
    });
    this.instrumentPanners = panners;
  }

  public updateMixer(
    masterVolume: number,
    sectionVolumes: Record<SectionFamily, number>,
    sectionMuted: Record<SectionFamily, boolean>,
    cuedSection: SectionFamily | null,
    dynamicGain: number,
  ) {
    if (!this.ctx || !this.masterGain || !this.sectionGains) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(masterVolume * dynamicGain, now, 0.045);

    (Object.keys(this.sectionGains) as SectionFamily[]).forEach((fam) => {
      const muted = sectionMuted[fam];
      const cueBoost = cuedSection === fam ? 1.38 : 1.0;
      const target = muted ? 0.0001 : Math.min(1.4, sectionVolumes[fam] * cueBoost);
      this.sectionGains![fam].gain.setTargetAtTime(target, now, 0.05);
    });
  }

  public scheduleNote(note: ScoreNote, startTime: number, durationSec: number) {
    if (!this.ctx || !this.instrumentPanners) return;
    if (!STAGE_INSTRUMENTS.has(note.instrument)) return;

    const now = this.ctx.currentTime;
    // Prune expired voices cheaply without spawning setTimeout per note
    if (this.activeVoiceEndTimes.length > 0) {
      let writeIdx = 0;
      for (let i = 0; i < this.activeVoiceEndTimes.length; i++) {
        if (this.activeVoiceEndTimes[i] > now) {
          this.activeVoiceEndTimes[writeIdx++] = this.activeVoiceEndTimes[i];
        }
      }
      this.activeVoiceEndTimes.length = writeIdx;
    }
    if (this.activeVoiceEndTimes.length >= this.maxActiveVoices) return;

    // Rate-limit dense duplicate re-triggers per instrument (allows crisp chords without flooding CPU)
    const lastT = this.lastInstrumentTime.get(note.instrument) ?? -1;
    const minGap = note.instrument === 'snare' || note.instrument === 'timpani' ? 0.045 : 0.065;
    if (startTime - lastT < minGap && note.velocity < 0.72) return;
    this.lastInstrumentTime.set(note.instrument, startTime);

    const meta = INSTRUMENT_META[note.instrument];
    const dest = this.instrumentPanners[note.instrument];
    if (!dest) return;

    const cappedDur = Math.min(3.2, Math.max(0.08, durationSec));
    const playedSample = this.samples.triggerNote(
      this.ctx,
      dest,
      note,
      startTime,
      cappedDur,
      meta.baseGain,
    );
    if (!playedSample) {
      triggerInstrumentVoice(this.ctx, dest, note, startTime, cappedDur, meta.baseGain);
    }

    this.activeVoiceEndTimes.push(startTime + cappedDur + 0.35);
  }

  public scheduleMetronome(time: number, isDownbeat: boolean) {
    if (!this.ctx || !this.metronomeGain) return;
    playMetronomeClick(this.ctx, this.metronomeGain, time, isDownbeat);
  }

  public dispose() {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
    this.masterGain = null;
    this.sectionGains = null;
    this.instrumentPanners = null;
    this.reverbNode = null;
  }
}
