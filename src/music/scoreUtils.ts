import { DYNAMIC_GAINS, DYNAMIC_ORDER, type DynamicMark, type ScorePiece } from '../types/orchestra';

const NOTE_OFFSETS: Record<string, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
};

/** Converts MIDI note number (69 = A4) to frequency in Hz. */
export function midiToFrequency(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Parses scientific pitch notation like "C4", "F#5", "Bb3" into MIDI number. */
export function noteNameToMidi(name: string): number {
  const match = /^([A-Ga-g])([#b]?)(-?\d)$/.exec(name.trim());
  if (!match) {
    throw new Error(`Invalid note name: ${name}`);
  }
  const letter = match[1].toUpperCase();
  const accidental = match[2];
  const octave = Number(match[3]);
  let semitone = NOTE_OFFSETS[letter];
  if (accidental === '#') semitone += 1;
  if (accidental === 'b') semitone -= 1;
  return (octave + 1) * 12 + semitone;
}

/** Converts duration in beats to seconds at a given BPM. */
export function beatsToSeconds(beats: number, bpm: number): number {
  const safeBpm = clampBpm(bpm);
  return (beats * 60) / safeBpm;
}

/** Converts seconds to beats at a given BPM. */
export function secondsToBeats(seconds: number, bpm: number): number {
  const safeBpm = clampBpm(bpm);
  return (seconds * safeBpm) / 60;
}

export function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return 100;
  return Math.max(40, Math.min(200, Math.round(bpm * 10) / 10));
}

export function totalBeatsForPiece(piece: Pick<ScorePiece, 'beatsPerMeasure' | 'totalMeasures'>): number {
  return piece.beatsPerMeasure * piece.totalMeasures;
}

/** Returns 1-indexed measure and 1-indexed beat inside measure for a given 0-indexed beat position. */
export function getBarBeatPosition(
  currentBeat: number,
  beatsPerMeasure: number,
  totalMeasures: number,
): { measure: number; beat: number; beatPhase: number; clampedBeat: number } {
  const totalBeats = beatsPerMeasure * totalMeasures;
  const clampedBeat = Math.max(0, Math.min(totalBeats, currentBeat));
  const rawMeasure = Math.floor(clampedBeat / beatsPerMeasure);
  const measure = Math.min(totalMeasures, Math.max(1, rawMeasure + 1));
  const beatInMeasure = clampedBeat - rawMeasure * beatsPerMeasure;
  const beat = Math.min(beatsPerMeasure, Math.floor(beatInMeasure) + 1);
  const beatPhase = beatInMeasure - Math.floor(beatInMeasure);
  return { measure, beat, beatPhase, clampedBeat };
}

/** Computes linear gain multiplier for a dynamic mark with optional expression offset (-0.5..+0.5). */
export function getDynamicGain(mark: DynamicMark, offset = 0): number {
  const base = DYNAMIC_GAINS[mark] ?? 0.72;
  return Math.max(0.08, Math.min(1.3, base + offset));
}

/** Steps a dynamic mark louder (+1) or softer (-1), returning the adjacent mark. */
export function stepDynamicMark(current: DynamicMark, direction: 1 | -1): DynamicMark {
  const idx = DYNAMIC_ORDER.indexOf(current);
  const next = Math.max(0, Math.min(DYNAMIC_ORDER.length - 1, idx + direction));
  return DYNAMIC_ORDER[next];
}

/** Returns notes from a piece falling in the half-open interval [startBeat, endBeat). */
export function getNotesInWindow(piece: ScorePiece, startBeat: number, endBeat: number) {
  return piece.notes.filter((note) => note.beat >= startBeat && note.beat < endBeat);
}

/**
 * Computes normalized 2D conducting baton position (x, y in roughly [-1, 1])
 * following classical orchestra beat patterns (2/4, 3/4, 4/4, 5/4, 6/8, 7/8).
 * Any higher meter maps smoothly onto the 4/4 pattern, and indices are clamped
 * so anchor lookups can never go out of bounds.
 *
 * Y=+1 is high (preparation / upbeat), Y=-1 is low (ictus / downbeat).
 */
export function getConductingPatternPoint(
  beatsPerMeasure: number,
  beatInMeasure: number,
): { x: number; y: number } {
  const count = Number.isFinite(beatsPerMeasure) && beatsPerMeasure >= 2
    ? Math.round(beatsPerMeasure)
    : 4;
  const safeBeat = Number.isFinite(beatInMeasure) ? beatInMeasure : 0;
  const b = ((safeBeat % count) + count) % count;
  const smooth = (t: number) => t * t * (3 - 2 * t);
  const lerp = (a: number, c: number, t: number) => a + (c - a) * t;

  if (count === 2) {
    // Classical 2/4: 1 down-right, 2 up-center
    const seg = Math.min(1, Math.max(0, Math.floor(b)));
    const t = b - seg;
    if (seg === 0) {
      return {
        x: Math.sin(t * Math.PI) * -0.28,
        y: lerp(0.9, -0.82, smooth(t)) - Math.sin(t * Math.PI) * 0.12,
      };
    }
    return {
      x: Math.sin(t * Math.PI) * 0.42,
      y: lerp(-0.82, 0.9, smooth(t)) - Math.sin(t * Math.PI) * 0.15,
    };
  }

  let anchors: Array<{ x: number; y: number }>;
  let patternBeat = b;

  if (count === 3) {
    // Classical 3/4: 1 down, 2 right, 3 up
    anchors = [
      { x: 0.0, y: 0.92 },   // start / prep peak
      { x: 0.0, y: -0.82 },  // beat 1 ictus
      { x: 0.78, y: -0.25 }, // beat 2 outward right
      { x: 0.0, y: 0.92 },   // beat 3 upbeat back to center
    ];
  } else if (count === 5) {
    // Classical 5/4 (3+2): 1 down, 2 left, 3 left-out, 4 right, 5 up
    anchors = [
      { x: 0.0, y: 0.95 },
      { x: 0.0, y: -0.84 },
      { x: -0.52, y: -0.4 },
      { x: -0.84, y: -0.22 },
      { x: 0.78, y: -0.28 },
      { x: 0.0, y: 0.95 },
    ];
  } else if (count === 6) {
    // Classical 6/8: 1 down, 2 left-in, 3 left-out, 4 right-across, 5 right-out, 6 up
    anchors = [
      { x: 0.0, y: 0.95 },
      { x: 0.0, y: -0.84 },
      { x: -0.46, y: -0.44 },
      { x: -0.82, y: -0.28 },
      { x: 0.42, y: -0.36 },
      { x: 0.86, y: -0.18 },
      { x: 0.0, y: 0.95 },
    ];
  } else if (count === 7) {
    // Classical 7/8: 1 down, 2 left, 3 left-out, 4 center, 5 right, 6 right-out, 7 up
    anchors = [
      { x: 0.0, y: 0.95 },
      { x: 0.0, y: -0.84 },
      { x: -0.48, y: -0.45 },
      { x: -0.82, y: -0.25 },
      { x: -0.15, y: -0.42 },
      { x: 0.52, y: -0.32 },
      { x: 0.86, y: -0.18 },
      { x: 0.0, y: 0.95 },
    ];
  } else {
    // Classical 4/4: 1 down, 2 left (inward), 3 right (outward), 4 up
    anchors = [
      { x: 0.0, y: 0.95 },   // prep
      { x: 0.0, y: -0.84 },  // beat 1 down
      { x: -0.68, y: -0.32 }, // beat 2 left
      { x: 0.82, y: -0.28 }, // beat 3 right
      { x: 0.0, y: 0.95 },   // beat 4 up
    ];
    if (count !== 4) {
      patternBeat = (b / count) * 4;
    }
  }

  const seg = Math.min(anchors.length - 2, Math.max(0, Math.floor(patternBeat)));
  const t = patternBeat - seg;
  const p0 = anchors[seg];
  const p1 = anchors[seg + 1];
  const arcY = count === 3 ? (seg === 0 ? -0.18 : -0.28) : (seg === 0 ? -0.05 : -0.26);
  return {
    x: lerp(p0.x, p1.x, smooth(t)),
    y: lerp(p0.y, p1.y, smooth(t)) + Math.sin(t * Math.PI) * arcY,
  };
}

/** Validates basic structural integrity of a score piece. */
export function validateScorePiece(piece: ScorePiece): string[] {
  const errors: string[] = [];
  if (piece.defaultBpm < 40 || piece.defaultBpm > 200) {
    errors.push(`BPM fuori intervallo: ${piece.defaultBpm}`);
  }
  if (piece.beatsPerMeasure < 2 || piece.beatsPerMeasure > 7) {
    errors.push(`Battuta non supportata: ${piece.beatsPerMeasure}`);
  }
  if (piece.notes.length === 0) {
    errors.push('Partitura vuota');
  }
  const maxBeats = totalBeatsForPiece(piece);
  piece.notes.forEach((n, idx) => {
    if (n.beat < 0 || n.beat >= maxBeats) {
      errors.push(`Nota ${idx} fuori durata (${n.beat}/${maxBeats})`);
    }
    if (n.duration <= 0) {
      errors.push(`Nota ${idx} durata non valida (${n.duration})`);
    }
    if (n.midi < 21 || n.midi > 108) {
      errors.push(`Nota ${idx} MIDI fuori range (${n.midi})`);
    }
  });
  return errors;
}
