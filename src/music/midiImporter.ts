import { Midi } from '@tonejs/midi';
import {
  STAGE_INSTRUMENTS,
  type InstrumentId,
  type ScoreNote,
  type ScorePiece,
} from '../types/orchestra';

const MAX_IMPORTED_NOTES = 9000;
const QUANTIZE_BEATS = 0.0625; // 1/16th beat grid for duplicate-track collapsing

const MAX_POLYPHONY_PER_SLICE: Partial<Record<InstrumentId, number>> = {
  piano: 3,
  harp: 3,
  violin1: 2,
  violin2: 2,
  viola: 2,
  cello: 2,
  bass: 1,
  tuba: 1,
  timpani: 1,
  bassDrum: 1,
  snare: 1,
  cymbals: 1,
  triangle: 1,
  tubularBells: 1,
};

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, 0));
}

const UNSUPPORTED_NAME_RE =
  /celest|vibraphon|glockenspiel|marimb|xylophon|choir|chorus|vocal|voice|soprano|alto|tenor|baritone|ooh|aah|guitar|ukulele|banjo|sitar|mandolin|electric\s*bass|synth|pad|lead|organ|harpsichord|clavinet|accordion|harmonica|sax|bagpipe|whistle|recorder|ocarina|pan\s*flute|kalimba|music\s*box|fx|effect|applause|helicopter|gunshot|bird|ocean|wind|telephone/;

/**
 * Strictly maps General MIDI programs & track names ONLY to the 21 instruments
 * physically present on the 3D stage. Returns null for any unsupported instrument
 * so non-orchestral tracks are cleanly skipped instead of being dumped onto random sections.
 */
function mapTrackToInstrument(
  program: number,
  channel: number,
  trackName: string,
  gmName: string,
  index: number,
  avgMidi: number,
): InstrumentId | null {
  if (channel === 9) return 'snare'; // drum notes mapped individually in mapDrumMidiToInstrument

  const combined = `${trackName} ${gmName}`.toLowerCase().trim();
  const hasExplicitName = trackName.trim().length > 0;

  // Reject explicitly unsupported instrument names immediately
  if (combined && UNSUPPORTED_NAME_RE.test(combined)) {
    return null;
  }

  // Prefer explicit user track name when meaningful
  if (hasExplicitName) {
    const name = trackName.toLowerCase();
    if (/violin\s*2|second\s*violin|violino\s*2|vln\s*2/.test(name)) return 'violin2';
    if (/violin|violino|vln/.test(name)) return index % 2 === 1 && avgMidi < 68 ? 'violin2' : 'violin1';
    if (/viola|vla/.test(name)) return 'viola';
    if (/cello|violoncello|vlc/.test(name)) return 'cello';
    if (/contrabbass|contrabass|double\s*bass|string\s*bass/.test(name)) return 'bass';
    if (/^bass$/.test(name.trim())) return 'bass';
    if (/flut|piccol/.test(name)) return 'flute';
    if (/obo|cor\s*anglais|english\s*horn/.test(name)) return 'oboe';
    if (/clarinet/.test(name)) return 'clarinet';
    if (/bassoon|fagott/.test(name)) return 'bassoon';
    if (/french\s*horn|corno|horn/.test(name)) return 'horn';
    if (/trumpet|tromba|cornet/.test(name)) return 'trumpet';
    if (/trombone/.test(name)) return 'trombone';
    if (/tuba|euphon/.test(name)) return 'tuba';
    if (/timpan/.test(name)) return 'timpani';
    if (/snare|rullante/.test(name)) return 'snare';
    if (/bass\s*drum|grancassa|kick/.test(name)) return 'bassDrum';
    if (/cymbal|piatt/.test(name)) return 'cymbals';
    if (/tubular\s*bell|chime|campan/.test(name)) return 'tubularBells';
    if (/triang/.test(name)) return 'triangle';
    if (/harp|arpa/.test(name)) return 'harp';
    if (/piano|pianoforte/.test(name)) return 'piano';
  }

  // Strict General MIDI program mapping (ONLY our 21 on-stage orchestral instruments!)
  if (program >= 0 && program <= 3) return 'piano'; // Acoustic pianos only
  if (program === 14) return 'tubularBells';
  if (program === 40) return avgMidi < 66 ? 'violin2' : 'violin1';
  if (program === 41) return 'viola';
  if (program === 42) return 'cello';
  if (program === 43) return 'bass';
  if (program === 46) return 'harp';
  if (program === 47) return 'timpani';
  // Genuine orchestral string techniques/ensembles (44 tremolo, 45 pizzicato, 48-49 string ensemble)
  if (program === 44 || program === 45 || program === 48 || program === 49) {
    if (avgMidi >= 69) return 'violin1';
    if (avgMidi >= 60) return 'violin2';
    if (avgMidi >= 52) return 'viola';
    return 'cello';
  }
  if (program === 56 || program === 59) return 'trumpet';
  if (program === 57) return 'trombone';
  if (program === 58) return 'tuba';
  if (program === 60) return 'horn';
  if (program === 61) return avgMidi < 52 ? 'trombone' : 'horn'; // Brass section
  if (program === 68 || program === 69) return 'oboe';
  if (program === 70) return 'bassoon';
  if (program === 71) return 'clarinet';
  if (program === 72 || program === 73) return 'flute'; // Piccolo & Flute

  // Unknown/unsupported GM program -> skip track cleanly!
  return null;
}

/**
 * Strictly maps GM percussion channel-9 MIDI notes ONLY to our 6 stage percussion instruments.
 * Hi-hats, rides, claps, cowbells, shakers, etc. return null and are skipped cleanly.
 */
function mapDrumMidiToInstrument(midiNote: number): InstrumentId | null {
  if (midiNote === 35 || midiNote === 36) return 'bassDrum';
  if (midiNote === 38 || midiNote === 40) return 'snare';
  if (
    midiNote === 41 ||
    midiNote === 43 ||
    midiNote === 45 ||
    midiNote === 47 ||
    midiNote === 48 ||
    midiNote === 50
  ) {
    return 'timpani';
  }
  if (midiNote === 49 || midiNote === 52 || midiNote === 55 || midiNote === 57) return 'cymbals';
  if (midiNote === 80 || midiNote === 81) return 'triangle';
  return null;
}

/**
 * Async chunked Standard MIDI File (.mid/.midi) parser that yields to the main thread
 * between tracks so large film-score MIDIs never freeze the UI or WebGL canvas, and skips
 * any track whose instrument is not physically present in our orchestra.
 */
export async function parseMidiFileToScoreAsync(
  arrayBuffer: ArrayBuffer,
  fileName: string,
  onProgress?: (fraction: number, message: string) => void,
): Promise<ScorePiece> {
  onProgress?.(0.05, 'Lettura file MIDI...');
  await yieldToMainThread();

  const midi = new Midi(arrayBuffer);
  const ppq = midi.header.ppq || 480;
  const tempoBpm = Math.round(
    Math.max(48, Math.min(184, midi.header.tempos[0]?.bpm ?? 112)),
  );
  const ts = midi.header.timeSignatures[0]?.timeSignature;
  const beatsPerMeasure = ts && ts[0] >= 2 && ts[0] <= 7 ? ts[0] : 4;

  const cleanTitle =
    midi.name?.trim() ||
    fileName.replace(/\.(mid|midi)$/i, '').replace(/[_-]+/g, ' ').trim() ||
    'Brano MIDI personalizzato';

  const nonEmptyTracks = midi.tracks.filter((t) => t.notes.length > 0);
  const totalTracks = Math.max(1, nonEmptyTracks.length);

  const dedup = new Map<string, ScoreNote>();
  let includedTrackCount = 0;
  let skippedTrackCount = 0;
  const skippedTrackLabels: string[] = [];

  for (let trackIdx = 0; trackIdx < nonEmptyTracks.length; trackIdx++) {
    const track = nonEmptyTracks[trackIdx];
    const isPerc = track.channel === 9 || track.instrument.percussion;
    const avgMidi =
      track.notes.reduce((sum, n) => sum + n.midi, 0) / track.notes.length;

    const baseInstrument = mapTrackToInstrument(
      track.instrument.number,
      isPerc ? 9 : track.channel,
      track.name || '',
      track.instrument.name || '',
      trackIdx,
      avgMidi,
    );

    if (!baseInstrument || (!isPerc && !STAGE_INSTRUMENTS.has(baseInstrument))) {
      skippedTrackCount += 1;
      const label = (track.name || track.instrument.name || `Traccia ${trackIdx + 1}`).trim();
      if (label && !skippedTrackLabels.includes(label) && skippedTrackLabels.length < 5) {
        skippedTrackLabels.push(label);
      }
    } else {
      let trackAddedNotes = 0;
      for (const n of track.notes) {
        const velocity = Math.max(0.18, Math.min(1, n.velocity || 0.72));
        if (velocity < 0.2) continue;
        const inst = isPerc ? mapDrumMidiToInstrument(n.midi) : baseInstrument;
        if (!inst || !STAGE_INSTRUMENTS.has(inst)) continue;

        const beat = n.ticks / ppq;
        const duration = Math.max(0.1, n.durationTicks / ppq);
        const qBeat = Math.round(beat / QUANTIZE_BEATS);
        const key = `${inst}:${qBeat}:${n.midi}`;
        const existing = dedup.get(key);
        if (!existing) {
          dedup.set(key, { instrument: inst, beat, duration, midi: n.midi, velocity });
        } else if (velocity > existing.velocity) {
          existing.velocity = velocity;
          existing.duration = Math.max(existing.duration, duration);
        }
        trackAddedNotes += 1;
      }

      if (trackAddedNotes > 0) {
        includedTrackCount += 1;
      } else {
        skippedTrackCount += 1;
        const label = (track.name || track.instrument.name || `Percussioni ${trackIdx + 1}`).trim();
        if (label && !skippedTrackLabels.includes(label) && skippedTrackLabels.length < 5) {
          skippedTrackLabels.push(label);
        }
      }
    }

    if (trackIdx % 3 === 0) {
      onProgress?.(
        0.1 + (trackIdx / totalTracks) * 0.6,
        `Analisi tracce (${trackIdx + 1}/${totalTracks})...`,
      );
      await yieldToMainThread();
    }
  }

  if (dedup.size === 0) {
    throw new Error('Nessuna traccia compatibile con gli strumenti dell’orchestra trovata nel MIDI.');
  }

  onProgress?.(0.75, 'Ottimizzazione polifonia...');
  await yieldToMainThread();

  // Per-(instrument, 1/8-beat) polyphony thinning keeping melody (highest) & bass (lowest)
  const sliceMap = new Map<string, ScoreNote[]>();
  dedup.forEach((note) => {
    const slice = Math.round(note.beat / 0.125);
    const key = `${note.instrument}:${slice}`;
    let list = sliceMap.get(key);
    if (!list) {
      list = [];
      sliceMap.set(key, list);
    }
    list.push(note);
  });

  const thinned: ScoreNote[] = [];
  sliceMap.forEach((list) => {
    const limit = MAX_POLYPHONY_PER_SLICE[list[0].instrument] ?? 2;
    if (list.length <= limit) {
      thinned.push(...list);
    } else {
      list.sort((a, b) => a.midi - b.midi);
      thinned.push(list[0]);
      if (limit >= 2) thinned.push(list[list.length - 1]);
      if (limit >= 3) thinned.push(list[Math.floor(list.length / 2)]);
    }
  });

  onProgress?.(0.9, 'Ordinamento partitura...');
  await yieldToMainThread();

  thinned.sort((a, b) => a.beat - b.beat);
  let finalNotes = thinned;
  if (thinned.length > MAX_IMPORTED_NOTES) {
    const stride = thinned.length / MAX_IMPORTED_NOTES;
    finalNotes = [];
    for (let i = 0; i < MAX_IMPORTED_NOTES; i++) {
      finalNotes.push(thinned[Math.floor(i * stride)]);
    }
  }

  const lastEnd = finalNotes.reduce((m, n) => Math.max(m, n.beat + n.duration), beatsPerMeasure);
  const totalMeasures = Math.max(1, Math.ceil(lastEnd / beatsPerMeasure));

  const subtitle =
    skippedTrackCount > 0
      ? `${includedTrackCount} tracce · ${skippedTrackCount} escluse (non presenti)`
      : `${includedTrackCount} tracce orchestrali`;

  onProgress?.(1, 'Partitura pronta');

  return {
    id: `midi_${Date.now()}`,
    title: cleanTitle.slice(0, 48),
    subtitle,
    composer: 'Brano personalizzato (.mid)',
    keySignature: midi.header.keySignatures[0]?.key || 'Auto',
    defaultBpm: tempoBpm,
    beatsPerMeasure,
    totalMeasures,
    notes: finalNotes,
    includedTrackCount,
    skippedTrackCount,
    skippedTrackLabels,
  };
}
