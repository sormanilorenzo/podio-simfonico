import { AudioEngine } from '../audio/AudioEngine';
import type { AudioLibraryMode } from '../audio/RealSampleLibrary';
import { getScoreById, registerCustomScore } from './ScoreLibrary';
import {
  beatsToSeconds,
  getBarBeatPosition,
  getDynamicGain,
  stepDynamicMark,
  totalBeatsForPiece,
} from './scoreUtils';
import { useOrchestraStore } from '../store/orchestraStore';
import {
  INSTRUMENT_META,
  STAGE_INSTRUMENTS,
  type InstrumentId,
  type LivePerformanceBus,
  type ScorePiece,
  type SectionFamily,
} from '../types/orchestra';

/**
 * Look-ahead synchronized music scheduler linking Web Audio playback
 * directly to the 3D LivePerformanceBus for zero-drift audio/animation sync.
 */
export class MusicEngine {
  private audio = new AudioEngine();
  private bus: LivePerformanceBus;
  private piece: ScorePiece;
  private timerId: number | null = null;
  private currentBeat = 0;
  private nextBeatToSchedule = 0;
  private lastScheduledNoteIndex = 0;
  private lastUiSyncMs = 0;
  private lastRampStepMs = 0;
  private lastWallTimeMs = 0;
  private sortedNotes: ScorePiece['notes'] = [];

  constructor(bus: LivePerformanceBus) {
    this.bus = bus;
    const store = useOrchestraStore.getState();
    this.audio.setSampleStatusListener((st) => {
      useOrchestraStore.getState().setSampleStatus(st);
    });
    this.piece = getScoreById(store.selectedPieceId);
    this.preparePiece(this.piece);
  }

  private prepareSeq = 0;

  private preparePiece(piece: ScorePiece) {
    this.piece = piece;
    this.sortedNotes = piece.notes
      .filter((n) => STAGE_INSTRUMENTS.has(n.instrument))
      .sort((a, b) => a.beat - b.beat);
    this.bus.beatsPerMeasure = piece.beatsPerMeasure;
    this.bus.totalBeats = totalBeatsForPiece(piece);
    this.bus.bpm = useOrchestraStore.getState().bpm;
  }

  private getUsedInstruments(): InstrumentId[] {
    return Array.from(new Set(this.sortedNotes.map((n) => n.instrument)));
  }

  private async preloadAndMaybePlay(playAfter: boolean, startProgress = 0): Promise<void> {
    const seq = ++this.prepareSeq;
    const store = useOrchestraStore.getState();
    const used = this.getUsedInstruments();

    if (this.audio.areInstrumentsReady(used)) {
      store.setPieceLoading(false, 1, '');
      if (playAfter) this.startPlaybackNow();
      return;
    }

    const span = Math.max(0.1, 1 - startProgress);
    store.setPieceLoading(true, Math.max(0.05, startProgress), `Preparazione suoni (0/${used.length})...`);
    const ok = await this.audio.preloadInstrumentsForPiece(used, (loaded, total, label) => {
      if (seq !== this.prepareSeq) return;
      const localFrac = total > 0 ? loaded / total : 1;
      useOrchestraStore.getState().setPieceLoading(true, startProgress + localFrac * span, label);
    });

    if (seq !== this.prepareSeq) return;
    useOrchestraStore.getState().setPieceLoading(false, 1, '');

    if (ok && playAfter) {
      this.startPlaybackNow();
    }
  }

  private startPlaybackNow() {
    const ctx = this.audio.ensureContext();
    const store = useOrchestraStore.getState();
    store.setAudioReady(ctx.state === 'running');

    if (store.status === 'stopped') {
      this.currentBeat = 0;
      this.nextBeatToSchedule = 0;
      this.lastScheduledNoteIndex = 0;
    }

    store.setStatus('playing');
    this.bus.isPlaying = true;
    this.lastWallTimeMs = performance.now();
    this.syncMixer();

    if (this.timerId === null) {
      this.timerId = window.setInterval(() => this.tick(), 30);
    }
  }

  public loadPiece(pieceId: string) {
    const piece = getScoreById(pieceId);
    const wasPlaying = useOrchestraStore.getState().status === 'playing';
    this.audio.cancelPreload();
    this.stop();
    const store = useOrchestraStore.getState();
    store.setPieceNotice(null);
    store.setSelectedPieceId(
      piece.id,
      piece.defaultBpm,
      piece.totalMeasures,
      piece.beatsPerMeasure,
    );
    this.preparePiece(piece);
    if (wasPlaying) {
      void this.preloadAndMaybePlay(true, 0);
    }
  }

  /**
   * Loads an imported MIDI piece WITHOUT starting playback until every instrument
   * sample used by the piece has completely finished loading.
   */
  public async loadCustomPiece(piece: ScorePiece): Promise<void> {
    registerCustomScore(piece);
    this.audio.cancelPreload();
    this.stop();
    const store = useOrchestraStore.getState();
    store.addCustomPiece({ id: piece.id, title: piece.title });
    store.setSelectedPieceId(
      piece.id,
      piece.defaultBpm,
      piece.totalMeasures,
      piece.beatsPerMeasure,
    );
    this.preparePiece(piece);

    const skipped = piece.skippedTrackCount ?? 0;
    const included = piece.includedTrackCount ?? 0;
    const skippedInfo =
      skipped > 0
        ? ` · ${skipped} ${skipped === 1 ? 'traccia esclusa' : 'tracce escluse'} (strumenti non presenti${
            piece.skippedTrackLabels && piece.skippedTrackLabels.length > 0
              ? `: ${piece.skippedTrackLabels.slice(0, 3).join(', ')}`
              : ''
          })`
        : '';

    // Preload strictly ONLY the instruments present in this MIDI and stay paused until ready
    await this.preloadAndMaybePlay(false, 0.45);
    if (useOrchestraStore.getState().selectedPieceId === piece.id) {
      useOrchestraStore
        .getState()
        .setPieceNotice(`Brano pronto (${included} tracce${skippedInfo}). Premi Avvia.`);
    }
  }

  public setAudioLibraryMode(mode: AudioLibraryMode) {
    const wasPlaying = useOrchestraStore.getState().status === 'playing';
    this.pause();
    this.audio.setAudioLibraryMode(mode);
    void this.preloadAndMaybePlay(wasPlaying);
  }

  public play() {
    const store = useOrchestraStore.getState();
    if (store.isLoadingPiece) return;
    const used = this.getUsedInstruments();
    if (!this.audio.areInstrumentsReady(used)) {
      void this.preloadAndMaybePlay(true);
      return;
    }
    this.startPlaybackNow();
  }

  public pause() {
    useOrchestraStore.getState().setStatus('paused');
    this.bus.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  public stop() {
    useOrchestraStore.getState().setStatus('stopped');
    this.bus.isPlaying = false;
    if (this.timerId !== null) {
      window.clearInterval(this.timerId);
      this.timerId = null;
    }
    this.currentBeat = 0;
    this.nextBeatToSchedule = 0;
    this.lastScheduledNoteIndex = 0;
    this.bus.currentBeat = 0;
    this.bus.beatPhase = 0;
    this.bus.beatIndexInMeasure = 0;
    this.bus.downbeatPulse = 0;
    useOrchestraStore.getState().setTransportPosition(1, 1);

    Object.values(this.bus.instruments).forEach((inst) => {
      inst.energy = 0;
      inst.activeNotes.length = 0;
    });
  }

  public seekToMeasure(measure: number) {
    const clampedM = Math.max(1, Math.min(this.piece.totalMeasures, Math.round(measure)));
    const targetBeat = (clampedM - 1) * this.piece.beatsPerMeasure;
    this.currentBeat = targetBeat;
    this.nextBeatToSchedule = Math.floor(targetBeat);
    this.lastScheduledNoteIndex = this.sortedNotes.findIndex((n) => n.beat >= targetBeat);
    if (this.lastScheduledNoteIndex < 0) this.lastScheduledNoteIndex = this.sortedNotes.length;
    this.bus.currentBeat = targetBeat;
    useOrchestraStore.getState().setTransportPosition(clampedM, 1);
  }

  public cueSection(section: SectionFamily) {
    this.bus.cuedSection = section;
    this.bus.cuedSectionUntil = performance.now() + 2600;
    useOrchestraStore.getState().triggerSectionCue(section);
    this.syncMixer();
  }

  public triggerDownbeatAccent(strength = 1) {
    this.bus.accentPulse = Math.max(this.bus.accentPulse, strength);
  }

  public syncMixer() {
    const s = useOrchestraStore.getState();
    const nowMs = performance.now();
    const activeCue =
      this.bus.cuedSection && nowMs < this.bus.cuedSectionUntil ? this.bus.cuedSection : null;
    if (!activeCue && s.cuedSection !== null) {
      s.triggerSectionCue(null);
      this.bus.cuedSection = null;
    }
    const dynamicGain = getDynamicGain(s.dynamicMark, (this.bus.accentPulse * 0.22));
    this.bus.effectiveDynamicGain = dynamicGain;
    this.audio.updateMixer(
      s.masterVolume,
      s.sectionVolumes,
      s.sectionMuted,
      activeCue,
      dynamicGain,
    );
  }

  private tick() {
    const nowMs = performance.now();
    const dtSec = Math.min(0.1, Math.max(0, (nowMs - this.lastWallTimeMs) / 1000));
    this.lastWallTimeMs = nowMs;

    const s = useOrchestraStore.getState();
    if (s.status !== 'playing') return;

    // Handle crescendo / diminuendo smooth dynamic stepping
    if (s.dynamicRamp !== 'none' && nowMs - this.lastRampStepMs > 1250) {
      this.lastRampStepMs = nowMs;
      const dir = s.dynamicRamp === 'crescendo' ? 1 : -1;
      const nextMark = stepDynamicMark(s.dynamicMark, dir);
      useOrchestraStore.setState({
        dynamicMark: nextMark,
        dynamicRamp:
          (dir === 1 && nextMark === 'ff') || (dir === -1 && nextMark === 'pp')
            ? 'none'
            : s.dynamicRamp,
      });
    }

    const bpm = s.bpm;
    this.bus.bpm = bpm;
    this.bus.currentBeat = this.currentBeat;

    // Decay gesture accent pulse
    this.bus.accentPulse = Math.max(0, this.bus.accentPulse - dtSec * 2.2);
    this.syncMixer();

    const beatsDelta = (dtSec * bpm) / 60;
    const totalBeats = totalBeatsForPiece(this.piece);
    const lookAheadBeats = (0.14 * bpm) / 60;
    const windowEnd = this.currentBeat + lookAheadBeats;
    const audioNow = this.audio.getCurrentTime();

    // Schedule metronome ticks on whole beats
    while (this.nextBeatToSchedule <= windowEnd && this.nextBeatToSchedule < totalBeats) {
      const beatDiff = Math.max(0, this.nextBeatToSchedule - this.currentBeat);
      const schedTime = audioNow + beatsToSeconds(beatDiff, bpm);
      const isDownbeat = this.nextBeatToSchedule % this.piece.beatsPerMeasure === 0;
      if (s.metronomeEnabled) {
        this.audio.scheduleMetronome(schedTime, isDownbeat);
      }
      if (isDownbeat && beatDiff < 0.08) {
        this.bus.downbeatPulse = 1.0;
      }
      this.nextBeatToSchedule += 1;
    }

    // Schedule musical notes in look-ahead window with burst cap so dense MIDIs never freeze the tab
    let scheduledThisTick = 0;
    const MAX_NOTES_PER_TICK = 14;
    while (this.lastScheduledNoteIndex < this.sortedNotes.length) {
      const note = this.sortedNotes[this.lastScheduledNoteIndex];
      if (note.beat > windowEnd) break;

      // Skip stale notes from behind playhead (e.g. after tab switch or scrub)
      if (note.beat < this.currentBeat - 0.5) {
        this.lastScheduledNoteIndex += 1;
        continue;
      }

      const inst = this.bus.instruments[note.instrument];
      const beatOffset = Math.max(0, note.beat - this.currentBeat);
      const schedAudioTime = audioNow + beatsToSeconds(beatOffset, bpm);
      const durSec = Math.max(0.08, beatsToSeconds(note.duration, bpm));

      if (scheduledThisTick < MAX_NOTES_PER_TICK) {
        const metaFam = INSTRUMENT_META[note.instrument].family;
        if (!s.sectionMuted[metaFam]) {
          this.audio.scheduleNote(note, schedAudioTime, durSec);
          scheduledThisTick += 1;
        }
      }

      if (inst) {
        const triggerMs = nowMs + beatsToSeconds(beatOffset, bpm) * 1000;
        const endMs = triggerMs + durSec * 1000;
        inst.lastMidi = note.midi;
        inst.lastVelocity = note.velocity;
        inst.lastBeat = note.beat;
        inst.lastDuration = note.duration;
        inst.lastTriggerTime = triggerMs;
        inst.bowDir = inst.bowDir === 1 ? -1 : 1;
        inst.energy = Math.min(1, Math.max(inst.energy, note.velocity));
        inst.activeNotes.push({
          midi: note.midi,
          startTime: triggerMs,
          endTime: endMs,
          velocity: note.velocity,
        });
        if (inst.activeNotes.length > 8) {
          inst.activeNotes.shift();
        }
      }

      this.lastScheduledNoteIndex += 1;
    }

    // Advance playhead
    this.currentBeat += beatsDelta;
    if (this.currentBeat >= totalBeats) {
      // Loop gracefully from beginning like a continuous concert rehearsal
      this.currentBeat = 0;
      this.nextBeatToSchedule = 0;
      this.lastScheduledNoteIndex = 0;
    }

    const pos = getBarBeatPosition(this.currentBeat, this.piece.beatsPerMeasure, this.piece.totalMeasures);
    this.bus.beatPhase = pos.beatPhase;
    this.bus.beatIndexInMeasure = pos.beat - 1;
    this.bus.downbeatPulse = Math.max(0, this.bus.downbeatPulse - dtSec * 3.0);

    // Throttle React store updates to ~10 Hz (never 60 Hz)
    if (nowMs - this.lastUiSyncMs > 100) {
      this.lastUiSyncMs = nowMs;
      s.setTransportPosition(pos.measure, pos.beat);
    }
  }

  public dispose() {
    this.stop();
    this.audio.dispose();
  }
}
