import type { InstrumentId, ScoreNote, ScorePiece } from '../types/orchestra';

function pushNote(
  notes: ScoreNote[],
  instrument: InstrumentId,
  beat: number,
  duration: number,
  midi: number,
  velocity: number,
  articulation?: ScoreNote['articulation'],
) {
  notes.push({ instrument, beat, duration, midi, velocity, articulation });
}

function buildOdeToJoy(): ScorePiece {
  const notes: ScoreNote[] = [];
  // 24 measures in 4/4, C Major (classic Beethoven Ode to Joy full-orchestra build!)
  // Phrase A (m. 1-4): E E F G | G F E D | C C D E | E. D D-
  // Phrase A' (m. 5-8): E E F G | G F E D | C C D E | D. C C-
  // Phrase B (m. 9-12): D D E C | D EF E C | D EF E D | C D G(low)
  // Phrase A'' (m. 13-16): E E F G | G F E D | C C D E | D. C C-
  // Finale (m. 17-24): Grand full-orchestra coda repeating climax & resolving C Major chord

  const themeLine: Array<Array<[number, number, number]>> = [
    // m1-4 (midi, offset, dur)
    [[64, 0, 1], [64, 1, 1], [65, 2, 1], [67, 3, 1]],
    [[67, 0, 1], [65, 1, 1], [64, 2, 1], [62, 3, 1]],
    [[60, 0, 1], [60, 1, 1], [62, 2, 1], [64, 3, 1]],
    [[64, 0, 1.5], [62, 1.5, 0.5], [62, 2, 2]],
    // m5-8
    [[64, 0, 1], [64, 1, 1], [65, 2, 1], [67, 3, 1]],
    [[67, 0, 1], [65, 1, 1], [64, 2, 1], [62, 3, 1]],
    [[60, 0, 1], [60, 1, 1], [62, 2, 1], [64, 3, 1]],
    [[62, 0, 1.5], [60, 1.5, 0.5], [60, 2, 2]],
    // m9-12 (Bridge)
    [[62, 0, 1], [62, 1, 1], [64, 2, 1], [60, 3, 1]],
    [[62, 0, 1], [64, 1, 0.5], [65, 1.5, 0.5], [64, 2, 1], [60, 3, 1]],
    [[62, 0, 1], [64, 1, 0.5], [65, 1.5, 0.5], [64, 2, 1], [62, 3, 1]],
    [[60, 0, 1], [62, 1, 1], [55, 2, 2]],
    // m13-16 (Return)
    [[64, 0, 1], [64, 1, 1], [65, 2, 1], [67, 3, 1]],
    [[67, 0, 1], [65, 1, 1], [64, 2, 1], [62, 3, 1]],
    [[60, 0, 1], [60, 1, 1], [62, 2, 1], [64, 3, 1]],
    [[62, 0, 1.5], [60, 1.5, 0.5], [60, 2, 2]],
    // m17-20 (Grand triumphant repeat of bridge-tag)
    [[64, 0, 1], [64, 1, 1], [65, 2, 1], [67, 3, 1]],
    [[67, 0, 1], [65, 1, 1], [64, 2, 1], [62, 3, 1]],
    [[60, 0, 1], [60, 1, 1], [62, 2, 1], [64, 3, 1]],
    [[62, 0, 1.5], [60, 1.5, 0.5], [60, 2, 2]],
    // m21-24 (Coda)
    [[67, 0, 1], [65, 1, 1], [64, 2, 1], [62, 3, 1]],
    [[60, 0, 1], [64, 1, 1], [67, 2, 2]],
    [[72, 0, 1], [72, 1, 1], [72, 2, 2]],
    [[72, 0, 4]],
  ];

  // Underlying bass roots per measure (C, G, C, G, C, G, C, G, etc.)
  const bassRoots: Array<[number, number]> = [
    [48, 43], [48, 43], [48, 41], [43, 43],
    [48, 43], [48, 43], [48, 43], [43, 48],
    [43, 48], [43, 48], [43, 41], [48, 43],
    [48, 43], [48, 43], [48, 41], [43, 48],
    [48, 43], [48, 43], [48, 41], [43, 48],
    [48, 43], [48, 48], [48, 43], [48, 48],
  ];

  // Harmony triad chords for inner voices & harp/piano
  const chords: Array<[number, number, number]> = [
    [60, 64, 67], [60, 64, 67], [60, 64, 67], [59, 62, 67],
    [60, 64, 67], [60, 64, 67], [60, 65, 69], [59, 62, 67],
    [59, 62, 67], [60, 64, 67], [59, 62, 67], [55, 59, 62],
    [60, 64, 67], [60, 64, 67], [60, 65, 69], [59, 62, 67],
    [60, 64, 67], [60, 64, 67], [60, 65, 69], [60, 64, 67],
    [60, 64, 67], [60, 64, 67], [60, 64, 67], [60, 64, 67],
  ];

  for (let m = 0; m < 24; m++) {
    const b0 = m * 4;
    const intensity =
      m < 4 ? 0.55 : m < 8 ? 0.68 : m < 12 ? 0.78 : m < 16 ? 0.88 : 0.96;
    const [root1, root2] = bassRoots[m];
    const triad = chords[m];

    // Primi Violini carry main theme throughout (octave higher from m.17)
    themeLine[m].forEach(([midi, off, dur]) => {
      const topMidi = m >= 16 ? midi + 12 : midi;
      pushNote(notes, 'violin1', b0 + off, dur * 0.94, topMidi, intensity, 'legato');
      // Secondi Violini harmonize a third/sixth below from m.5
      if (m >= 4) {
        const harm = midi - (midi === 64 ? 4 : midi === 67 ? 3 : midi === 65 ? 5 : 4);
        pushNote(notes, 'violin2', b0 + off, dur * 0.94, harm, intensity * 0.82, 'legato');
      }
      // Flauti double melody in high register from m.9
      if (m >= 8) {
        pushNote(notes, 'flute', b0 + off, dur * 0.92, midi + 12, intensity * 0.76, 'legato');
      }
      // Oboi join from m.5
      if (m >= 4 && m < 20) {
        pushNote(notes, 'oboe', b0 + off, dur * 0.9, midi, intensity * 0.65, 'legato');
      }
      // Trumpets fanfare main melody from m.13
      if (m >= 12) {
        pushNote(notes, 'trumpet', b0 + off, dur * 0.84, midi, intensity * 0.88, 'marcato');
      }
    });

    // Viole rhythmic accompaniment
    for (let beat = 0; beat < 4; beat++) {
      pushNote(notes, 'viola', b0 + beat, 0.9, triad[beat % 3], intensity * 0.62);
    }

    // Violoncelli & Contrabbassi warm bass
    pushNote(notes, 'cello', b0, 1.92, root1, intensity * 0.85, 'legato');
    pushNote(notes, 'cello', b0 + 2, 1.92, root2, intensity * 0.82, 'legato');
    pushNote(notes, 'bass', b0, 1.95, root1 - 12, intensity * 0.86, 'legato');
    pushNote(notes, 'bass', b0 + 2, 1.95, root2 - 12, intensity * 0.84, 'legato');

    // Clarinetti & Fagotti warm harmony from m.5
    if (m >= 4) {
      pushNote(notes, 'clarinet', b0, 3.8, triad[1], intensity * 0.56, 'legato');
      pushNote(notes, 'bassoon', b0, 1.9, root1 - 12 + 12, intensity * 0.62, 'legato');
      pushNote(notes, 'bassoon', b0 + 2, 1.9, root2 - 12 + 12, intensity * 0.6, 'legato');
    }

    // Corni Francesi majestic sustained fifths from m.5
    if (m >= 4) {
      pushNote(notes, 'horn', b0, 3.8, triad[0] - 12, intensity * 0.68, 'legato');
      pushNote(notes, 'horn', b0, 3.8, triad[2] - 12, intensity * 0.64, 'legato');
    }

    // Tromboni & Tuba heroic brass backing from m.12
    if (m >= 12) {
      pushNote(notes, 'trombone', b0, 1.85, triad[0] - 12, intensity * 0.72, 'marcato');
      pushNote(notes, 'trombone', b0 + 2, 1.85, triad[2] - 12, intensity * 0.72, 'marcato');
      pushNote(notes, 'tuba', b0, 3.85, root1 - 12, intensity * 0.76, 'legato');
    }

    // Timpani rolls/hits
    if (m >= 8) {
      pushNote(notes, 'timpani', b0, 0.9, root1, intensity * 0.86);
      pushNote(notes, 'timpani', b0 + 2, 0.9, root2, intensity * 0.74);
      if (m === 22 || m === 23) {
        pushNote(notes, 'timpani', b0 + 1, 0.4, 48, 0.92, 'roll');
        pushNote(notes, 'timpani', b0 + 3, 0.4, 43, 0.92, 'roll');
      }
    }

    // Grancassa, Rullante, Piatti, Campane, Triangolo
    if (m >= 12) {
      pushNote(notes, 'bassDrum', b0, 0.8, 36, intensity * 0.78);
      if (m % 2 === 1 || m >= 16) {
        pushNote(notes, 'snare', b0 + 1, 0.25, 38, intensity * 0.56);
        pushNote(notes, 'snare', b0 + 3, 0.25, 38, intensity * 0.56);
      }
      if (m === 12 || m === 16 || m === 20 || m === 23) {
        pushNote(notes, 'cymbals', b0, 2.5, 49, intensity * 0.82);
        pushNote(notes, 'tubularBells', b0, 3.2, 60 + (m === 23 ? 12 : 0), intensity * 0.72);
      }
      if (m >= 16) {
        pushNote(notes, 'triangle', b0 + 2, 0.6, 84, intensity * 0.55);
      }
    }

    // Arpa sweeping arpeggios
    if (m >= 2 && m % 2 === 0) {
      const arp = [triad[0], triad[1], triad[2], triad[0] + 12, triad[1] + 12, triad[2] + 12];
      arp.forEach((p, idx) => {
        pushNote(notes, 'harp', b0 + idx * 0.5, 1.8, p, intensity * 0.6, 'arpeggio');
      });
    }

    // Pianoforte a coda rich harmonic accompaniment & flourishes
    pushNote(notes, 'piano', b0, 1.9, root1, intensity * 0.62);
    pushNote(notes, 'piano', b0, 1.9, triad[0], intensity * 0.58);
    pushNote(notes, 'piano', b0 + 1, 0.9, triad[1], intensity * 0.54);
    pushNote(notes, 'piano', b0 + 2, 1.9, triad[2], intensity * 0.58);
    if (m >= 16) {
      pushNote(notes, 'piano', b0 + 3, 0.9, triad[0] + 12, intensity * 0.66);
    }

    // Celesta crystalline bell highlights on climax phrases
    if (m >= 16 && (m % 2 === 0 || m === 23)) {
      pushNote(notes, 'celesta', b0, 1.4, triad[2] + 12, intensity * 0.6);
      pushNote(notes, 'celesta', b0 + 2, 1.4, triad[0] + 24, intensity * 0.56);
    }
  }

  return {
    id: 'ode_to_joy',
    title: 'Inno alla Gioia — Finale',
    subtitle: 'Trascrizione sinfonica in Do Maggiore',
    composer: 'Ispirato a L. van Beethoven (Op. 125)',
    keySignature: 'Do maggiore',
    defaultBpm: 108,
    beatsPerMeasure: 4,
    totalMeasures: 24,
    notes,
    dynamicMarks: [
      { measure: 1, dynamic: 'p' },
      { measure: 5, dynamic: 'mp' },
      { measure: 9, dynamic: 'mf' },
      { measure: 13, dynamic: 'f' },
      { measure: 17, dynamic: 'ff' },
    ],
  };
}

function buildAdagioAurora(): ScorePiece {
  const notes: ScoreNote[] = [];
  // 20 measures in 3/4, G Minor (lyrical romantic waltz/adagio)
  const progression: Array<{ bass: number; chord: [number, number, number]; mel: Array<[number, number, number]> }> = [
    { bass: 43, chord: [55, 58, 62], mel: [[67, 0, 2], [70, 2, 1]] },
    { bass: 43, chord: [55, 58, 62], mel: [[69, 0, 1.5], [67, 1.5, 0.5], [65, 2, 1]] },
    { bass: 39, chord: [55, 58, 63], mel: [[63, 0, 2], [67, 2, 1]] },
    { bass: 38, chord: [54, 57, 62], mel: [[62, 0, 3]] },
    { bass: 43, chord: [55, 58, 62], mel: [[74, 0, 2], [72, 2, 1]] },
    { bass: 48, chord: [60, 63, 67], mel: [[70, 0, 1], [69, 1, 1], [67, 2, 1]] },
    { bass: 41, chord: [57, 60, 65], mel: [[69, 0, 2], [65, 2, 1]] },
    { bass: 46, chord: [58, 62, 65], mel: [[67, 0, 3]] },
    { bass: 48, chord: [60, 63, 67], mel: [[72, 0, 1.5], [74, 1.5, 0.5], [75, 2, 1]] },
    { bass: 46, chord: [58, 62, 65], mel: [[74, 0, 2], [70, 2, 1]] },
    { bass: 45, chord: [57, 60, 63], mel: [[72, 0, 1], [70, 1, 1], [69, 2, 1]] },
    { bass: 38, chord: [54, 57, 62], mel: [[69, 0, 2], [66, 2, 1]] },
    { bass: 43, chord: [55, 58, 62], mel: [[67, 0, 2], [70, 2, 1]] },
    { bass: 48, chord: [60, 63, 67], mel: [[72, 0, 1], [75, 1, 1], [74, 2, 1]] },
    { bass: 39, chord: [55, 58, 63], mel: [[70, 0, 2], [67, 2, 1]] },
    { bass: 38, chord: [54, 57, 62], mel: [[69, 0, 2], [66, 2, 1]] },
    { bass: 43, chord: [55, 58, 62], mel: [[67, 0, 3]] },
    { bass: 48, chord: [60, 63, 67], mel: [[67, 0, 2], [63, 2, 1]] },
    { bass: 38, chord: [54, 57, 62], mel: [[66, 0, 2], [69, 2, 1]] },
    { bass: 43, chord: [55, 58, 62], mel: [[67, 0, 3]] },
  ];

  progression.forEach((bar, m) => {
    const b0 = m * 3;
    const dyn = m < 4 ? 0.5 : m < 8 ? 0.65 : m < 14 ? 0.85 : 0.62;
    const { bass, chord, mel } = bar;

    // Strings warm lyrical swell
    mel.forEach(([midi, off, dur]) => {
      pushNote(notes, 'violin1', b0 + off, dur * 0.96, midi, dyn, 'legato');
      pushNote(notes, 'flute', b0 + off, dur * 0.94, midi + (m >= 8 ? 12 : 0), dyn * 0.78, 'legato');
      if (m >= 4) {
        pushNote(notes, 'oboe', b0 + off, dur * 0.9, midi, dyn * 0.65, 'legato');
      }
      if (m >= 8 && m < 16) {
        pushNote(notes, 'horn', b0 + off, dur * 0.94, midi - 12, dyn * 0.72, 'legato');
      }
    });

    pushNote(notes, 'violin2', b0 + 1, 0.9, chord[1], dyn * 0.58);
    pushNote(notes, 'violin2', b0 + 2, 0.9, chord[2], dyn * 0.56);
    pushNote(notes, 'viola', b0, 2.8, chord[0], dyn * 0.62, 'legato');
    pushNote(notes, 'cello', b0, 2.9, bass, dyn * 0.82, 'legato');
    pushNote(notes, 'bass', b0, 2.9, bass - 12, dyn * 0.78, 'legato');

    // Clarinet & Bassoon nocturnal blend
    pushNote(notes, 'clarinet', b0 + 1, 1.8, chord[2], dyn * 0.54, 'legato');
    pushNote(notes, 'bassoon', b0, 2.8, bass, dyn * 0.58, 'legato');

    // Harp continuous romantic arpeggios
    [chord[0], chord[1], chord[2], chord[0] + 12, chord[1] + 12, chord[2] + 12].forEach((p, idx) => {
      pushNote(notes, 'harp', b0 + idx * 0.5, 1.4, p, dyn * 0.72, 'arpeggio');
    });

    // Celesta & Piano shimmering dew drops
    pushNote(notes, 'celesta', b0 + 2, 1.2, chord[2] + 12, dyn * 0.58);
    pushNote(notes, 'piano', b0, 2.4, bass, dyn * 0.55);
    pushNote(notes, 'piano', b0 + 1, 1.6, chord[1], dyn * 0.48);

    // Subtle brass & timpani climax in m.9-15
    if (m >= 8 && m <= 15) {
      pushNote(notes, 'trombone', b0, 2.6, chord[0] - 12, dyn * 0.58, 'legato');
      pushNote(notes, 'tuba', b0, 2.6, bass - 12, dyn * 0.58, 'legato');
      pushNote(notes, 'timpani', b0, 1.2, bass, dyn * 0.72);
      if (m === 8 || m === 12) {
        pushNote(notes, 'cymbals', b0, 2.5, 49, 0.48);
        pushNote(notes, 'triangle', b0 + 2, 0.8, 86, 0.42);
      }
    }
    if (m === 19) {
      pushNote(notes, 'tubularBells', b0, 3.0, 67, 0.6);
      pushNote(notes, 'timpani', b0, 2.0, 43, 0.65);
    }
  });

  return {
    id: 'adagio_aurora',
    title: "Adagio d'Aurora",
    subtitle: 'Valzer sinfonico lirico in Sol minore',
    composer: 'Composizione originale per grande orchestra',
    keySignature: 'Sol minore',
    defaultBpm: 76,
    beatsPerMeasure: 3,
    totalMeasures: 20,
    notes,
    dynamicMarks: [
      { measure: 1, dynamic: 'p' },
      { measure: 5, dynamic: 'mp' },
      { measure: 9, dynamic: 'f' },
      { measure: 17, dynamic: 'p' },
    ],
  };
}

function buildOuvertureTrionfale(): ScorePiece {
  const notes: ScoreNote[] = [];
  // 20 measures in 4/4, D Major — crisp brass fanfare & concertante strings/piano
  const chords: Array<{ bass: number; tri: [number, number, number]; fanfare: Array<[number, number, number]> }> = [
    { bass: 50, tri: [62, 66, 69], fanfare: [[62, 0, 0.5], [66, 0.5, 0.5], [69, 1, 1], [74, 2, 2]] },
    { bass: 45, tri: [61, 64, 69], fanfare: [[73, 0, 1], [71, 1, 1], [69, 2, 2]] },
    { bass: 47, tri: [59, 62, 66], fanfare: [[71, 0, 0.5], [73, 0.5, 0.5], [74, 1, 1], [69, 2, 2]] },
    { bass: 45, tri: [61, 64, 69], fanfare: [[69, 0, 1.5], [66, 1.5, 0.5], [64, 2, 2]] },
    { bass: 50, tri: [62, 66, 69], fanfare: [[62, 0, 0.5], [62, 0.5, 0.5], [66, 1, 1], [69, 2, 1], [74, 3, 1]] },
    { bass: 43, tri: [59, 62, 67], fanfare: [[74, 0, 1], [71, 1, 1], [67, 2, 2]] },
    { bass: 45, tri: [61, 64, 69], fanfare: [[69, 0, 1], [73, 1, 1], [76, 2, 2]] },
    { bass: 50, tri: [62, 66, 69], fanfare: [[74, 0, 4]] },
  ];

  for (let m = 0; m < 20; m++) {
    const b0 = m * 4;
    const c = chords[m % chords.length];
    const dyn = m < 8 ? 0.86 : m < 16 ? 0.96 : 1.0;

    c.fanfare.forEach(([midi, off, dur]) => {
      pushNote(notes, 'trumpet', b0 + off, dur * 0.85, midi, dyn, 'marcato');
      pushNote(notes, 'violin1', b0 + off, dur * 0.9, midi + (m >= 8 ? 12 : 0), dyn * 0.92, 'marcato');
      pushNote(notes, 'flute', b0 + off, dur * 0.88, midi + 12, dyn * 0.78);
      if (m >= 4) {
        pushNote(notes, 'horn', b0 + off, dur * 0.9, midi - 12, dyn * 0.8);
      }
    });

    // Crisp spiccato strings on beats
    for (let beat = 0; beat < 4; beat++) {
      pushNote(notes, 'violin2', b0 + beat, 0.45, c.tri[beat % 3], dyn * 0.72, 'staccato');
      pushNote(notes, 'viola', b0 + beat, 0.45, c.tri[(beat + 1) % 3], dyn * 0.68, 'staccato');
      pushNote(notes, 'piano', b0 + beat, 0.6, c.tri[beat % 3] + (beat === 2 ? 12 : 0), dyn * 0.64);
    }

    pushNote(notes, 'cello', b0, 1.85, c.bass, dyn * 0.88);
    pushNote(notes, 'cello', b0 + 2, 1.85, c.bass + 7, dyn * 0.82);
    pushNote(notes, 'bass', b0, 1.9, c.bass - 12, dyn * 0.88);
    pushNote(notes, 'bass', b0 + 2, 1.9, c.bass - 5, dyn * 0.84);

    pushNote(notes, 'clarinet', b0, 3.6, c.tri[1], dyn * 0.62);
    pushNote(notes, 'oboe', b0 + 2, 1.8, c.tri[2], dyn * 0.58);
    pushNote(notes, 'bassoon', b0, 3.6, c.bass, dyn * 0.64);
    pushNote(notes, 'trombone', b0, 1.8, c.tri[0] - 12, dyn * 0.78, 'marcato');
    pushNote(notes, 'trombone', b0 + 2, 1.8, c.tri[2] - 12, dyn * 0.78, 'marcato');
    pushNote(notes, 'tuba', b0, 3.8, c.bass - 12, dyn * 0.8);

    // Driving timpani + snare + bassDrum march
    pushNote(notes, 'timpani', b0, 0.7, c.bass, dyn * 0.9);
    pushNote(notes, 'timpani', b0 + 2, 0.7, c.bass - 5, dyn * 0.82);
    pushNote(notes, 'bassDrum', b0, 0.7, 36, dyn * 0.84);
    pushNote(notes, 'snare', b0 + 1, 0.25, 38, dyn * 0.68);
    pushNote(notes, 'snare', b0 + 3, 0.25, 38, dyn * 0.68);
    pushNote(notes, 'snare', b0 + 3.5, 0.2, 38, dyn * 0.52);

    if (m % 4 === 0 || m === 19) {
      pushNote(notes, 'cymbals', b0, 2.4, 49, dyn * 0.86);
      pushNote(notes, 'tubularBells', b0, 3.0, 62 + (m === 19 ? 12 : 0), dyn * 0.78);
      pushNote(notes, 'triangle', b0 + 2, 0.6, 86, dyn * 0.6);
    }

    if (m % 2 === 0) {
      [c.tri[0], c.tri[1], c.tri[2], c.tri[0] + 12].forEach((p, idx) => {
        pushNote(notes, 'harp', b0 + idx * 0.5, 1.2, p, dyn * 0.62, 'arpeggio');
      });
    }
    if (m >= 8) {
      pushNote(notes, 'celesta', b0 + 2, 1.0, c.tri[2] + 12, dyn * 0.58);
    }
  }

  return {
    id: 'ouverture_trionfale',
    title: 'Ouverture Trionfale',
    subtitle: 'Marcia da concerto in Re Maggiore',
    composer: 'Composizione originale per orchestra sinfonica',
    keySignature: 'Re maggiore',
    defaultBpm: 126,
    beatsPerMeasure: 4,
    totalMeasures: 20,
    notes,
    dynamicMarks: [
      { measure: 1, dynamic: 'f' },
      { measure: 9, dynamic: 'ff' },
    ],
  };
}

export const SCORE_LIBRARY: ScorePiece[] = [
  buildOdeToJoy(),
  buildAdagioAurora(),
  buildOuvertureTrionfale(),
];

const customScores: ScorePiece[] = [];

export function registerCustomScore(piece: ScorePiece): void {
  const existingIdx = customScores.findIndex((p) => p.id === piece.id);
  if (existingIdx >= 0) {
    customScores[existingIdx] = piece;
  } else {
    customScores.unshift(piece);
  }
}

export function getAllScores(): ScorePiece[] {
  return [...customScores, ...SCORE_LIBRARY];
}

export function getScoreById(id: string): ScorePiece {
  return (
    customScores.find((p) => p.id === id) ??
    SCORE_LIBRARY.find((p) => p.id === id) ??
    SCORE_LIBRARY[0]
  );
}

