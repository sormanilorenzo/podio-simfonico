export type SectionFamily =
  | 'strings'
  | 'woodwinds'
  | 'brass'
  | 'percussion'
  | 'additional';

export type InstrumentId =
  | 'violin1'
  | 'violin2'
  | 'viola'
  | 'cello'
  | 'bass'
  | 'flute'
  | 'oboe'
  | 'clarinet'
  | 'bassoon'
  | 'horn'
  | 'trumpet'
  | 'trombone'
  | 'tuba'
  | 'timpani'
  | 'bassDrum'
  | 'snare'
  | 'cymbals'
  | 'tubularBells'
  | 'triangle'
  | 'harp'
  | 'piano'
  | 'celesta';

export type DynamicMark = 'pp' | 'p' | 'mp' | 'mf' | 'f' | 'ff';

export type CameraMode = 'director' | 'cinematic' | 'instrument';

export type FocusSection =
  | 'strings'
  | 'woodwinds'
  | 'brass'
  | 'percussion'
  | 'piano_harp';

export type PlaybackStatus = 'stopped' | 'playing' | 'paused';

export type GestureMode = 'off' | 'mouse' | 'webcam';

export interface ScoreNote {
  instrument: InstrumentId;
  /** Beat offset from the beginning of the piece (0-indexed, in quarter-note beats). */
  beat: number;
  /** Duration in quarter-note beats. */
  duration: number;
  /** MIDI pitch number (60 = C4). For unpitched percussion, a nominal pitch (e.g. 36). */
  midi: number;
  /** Dynamic velocity 0..1. */
  velocity: number;
  /** Optional articulation hint. */
  articulation?: 'legato' | 'staccato' | 'marcato' | 'roll' | 'arpeggio';
}

export interface ScorePiece {
  id: string;
  title: string;
  subtitle: string;
  composer: string;
  keySignature: string;
  defaultBpm: number;
  beatsPerMeasure: number;
  totalMeasures: number;
  notes: ScoreNote[];
  dynamicMarks?: Array<{ measure: number; dynamic: DynamicMark }>;
  includedTrackCount?: number;
  skippedTrackCount?: number;
  skippedTrackLabels?: string[];
}

/** Exact set of instruments physically present on the 3D stage (celesta was removed). */
export const STAGE_INSTRUMENTS: ReadonlySet<InstrumentId> = new Set<InstrumentId>([
  'violin1',
  'violin2',
  'viola',
  'cello',
  'bass',
  'flute',
  'oboe',
  'clarinet',
  'bassoon',
  'horn',
  'trumpet',
  'trombone',
  'tuba',
  'timpani',
  'bassDrum',
  'snare',
  'cymbals',
  'tubularBells',
  'triangle',
  'harp',
  'piano',
]);

export interface InstrumentMeta {
  id: InstrumentId;
  label: string;
  family: SectionFamily;
  pan: number; // -1 left .. +1 right
  baseGain: number;
}

export const INSTRUMENT_META: Record<InstrumentId, InstrumentMeta> = {
  violin1: { id: 'violin1', label: 'Primi Violini', family: 'strings', pan: -0.68, baseGain: 0.72 },
  violin2: { id: 'violin2', label: 'Secondi Violini', family: 'strings', pan: -0.25, baseGain: 0.62 },
  viola: { id: 'viola', label: 'Viole', family: 'strings', pan: 0.25, baseGain: 0.64 },
  cello: { id: 'cello', label: 'Violoncelli', family: 'strings', pan: 0.62, baseGain: 0.76 },
  bass: { id: 'bass', label: 'Contrabbassi', family: 'strings', pan: 0.82, baseGain: 0.82 },
  flute: { id: 'flute', label: 'Flauti', family: 'woodwinds', pan: -0.22, baseGain: 0.56 },
  oboe: { id: 'oboe', label: 'Oboi', family: 'woodwinds', pan: 0.08, baseGain: 0.5 },
  clarinet: { id: 'clarinet', label: 'Clarinetti', family: 'woodwinds', pan: 0.22, baseGain: 0.56 },
  bassoon: { id: 'bassoon', label: 'Fagotti', family: 'woodwinds', pan: 0.42, baseGain: 0.62 },
  horn: { id: 'horn', label: 'Corni Francesi', family: 'brass', pan: -0.45, baseGain: 0.66 },
  trumpet: { id: 'trumpet', label: 'Trombe', family: 'brass', pan: 0.08, baseGain: 0.52 },
  trombone: { id: 'trombone', label: 'Tromboni', family: 'brass', pan: 0.48, baseGain: 0.58 },
  tuba: { id: 'tuba', label: 'Tuba', family: 'brass', pan: 0.68, baseGain: 0.72 },
  timpani: { id: 'timpani', label: 'Timpani', family: 'percussion', pan: -0.52, baseGain: 0.82 },
  bassDrum: { id: 'bassDrum', label: 'Grancassa', family: 'percussion', pan: 0.05, baseGain: 0.86 },
  snare: { id: 'snare', label: 'Rullante', family: 'percussion', pan: 0.25, baseGain: 0.55 },
  cymbals: { id: 'cymbals', label: 'Piatti', family: 'percussion', pan: 0.48, baseGain: 0.42 },
  tubularBells: { id: 'tubularBells', label: 'Campane Tubolari', family: 'percussion', pan: 0.62, baseGain: 0.48 },
  triangle: { id: 'triangle', label: 'Triangolo', family: 'percussion', pan: 0.36, baseGain: 0.34 },
  harp: { id: 'harp', label: 'Arpa', family: 'additional', pan: -0.82, baseGain: 0.68 },
  piano: { id: 'piano', label: 'Pianoforte a Coda', family: 'additional', pan: -0.55, baseGain: 0.66 },
  celesta: { id: 'celesta', label: 'Celesta', family: 'additional', pan: -0.72, baseGain: 0.58 },
};

export const FAMILY_LABELS: Record<SectionFamily, string> = {
  strings: 'Archi',
  woodwinds: 'Legni',
  brass: 'Ottoni',
  percussion: 'Percussioni',
  additional: 'Pianoforte & Arpa',
};

export const DYNAMIC_GAINS: Record<DynamicMark, number> = {
  pp: 0.24,
  p: 0.4,
  mp: 0.56,
  mf: 0.72,
  f: 0.9,
  ff: 1.08,
};

export const DYNAMIC_ORDER: DynamicMark[] = ['pp', 'p', 'mp', 'mf', 'f', 'ff'];

export interface LiveInstrumentActivity {
  energy: number; // 0..1 smooth envelope for visual glow/posture
  lastMidi: number;
  lastVelocity: number;
  lastBeat: number;
  lastDuration: number;
  lastTriggerTime: number; // performance.now() ms
  bowDir: 1 | -1;
  activeNotes: Array<{ midi: number; startTime: number; endTime: number; velocity: number }>;
}

/** Mutable high-frequency state bus shared between MusicEngine and 3D render loop (zero React re-renders). */
export interface LivePerformanceBus {
  isPlaying: boolean;
  currentBeat: number;
  beatsPerMeasure: number;
  totalBeats: number;
  bpm: number;
  effectiveDynamicGain: number;
  beatPhase: number; // 0..1 inside current beat
  beatIndexInMeasure: number;
  downbeatPulse: number; // 1 on downbeat, decays to 0
  accentPulse: number; // triggered by conductor gesture downbeat
  cuedSection: SectionFamily | null;
  cuedSectionUntil: number; // performance.now() ms
  conductorHandX: number; // -1..1
  conductorHandY: number; // -1..1
  conductorUsingGesture: boolean;
  gestureAmplitude: number; // 0.3..1.4
  gestureLabel: string;
  instruments: Record<InstrumentId, LiveInstrumentActivity>;
}

export function createInitialLiveBus(): LivePerformanceBus {
  const instruments = {} as Record<InstrumentId, LiveInstrumentActivity>;
  (Object.keys(INSTRUMENT_META) as InstrumentId[]).forEach((id) => {
    instruments[id] = {
      energy: 0,
      lastMidi: 60,
      lastVelocity: 0,
      lastBeat: -1,
      lastDuration: 0.5,
      lastTriggerTime: -99999,
      bowDir: 1,
      activeNotes: [],
    };
  });

  return {
    isPlaying: false,
    currentBeat: 0,
    beatsPerMeasure: 4,
    totalBeats: 96,
    bpm: 108,
    effectiveDynamicGain: 0.72,
    beatPhase: 0,
    beatIndexInMeasure: 0,
    downbeatPulse: 0,
    accentPulse: 0,
    cuedSection: null,
    cuedSectionUntil: 0,
    conductorHandX: 0,
    conductorHandY: 0,
    conductorUsingGesture: false,
    gestureAmplitude: 1,
    gestureLabel: '',
    instruments,
  };
}
