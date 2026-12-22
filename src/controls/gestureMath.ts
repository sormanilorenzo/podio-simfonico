import type { DynamicMark, SectionFamily } from '../types/orchestra';

export interface GestureSample {
  /** Normalized cursor/hand X: -1 (left) .. +1 (right). */
  x: number;
  /** Normalized cursor/hand Y: -1 (bottom) .. +1 (top). */
  y: number;
  /** Timestamp in ms. */
  t: number;
}

export type GestureCommand =
  | { type: 'downbeat'; strength: number }
  | { type: 'preparation' }
  | { type: 'stop' }
  | { type: 'cue'; section: SectionFamily }
  | { type: 'none' };

export interface GestureClassification {
  command: GestureCommand;
  label: string;
  amplitude: number; // 0.3..1.4
  suggestedDynamic: DynamicMark;
}

/**
 * Classifies a short history of normalized hand/baton positions into
 * classical conducting gestures: downbeat accent, upbeat preparation,
 * cut-off/stop sweep, or section cue.
 */
export function classifyGesture(
  samples: GestureSample[],
  nowMs: number,
  lastCommandMs: number,
  cooldownMs = 380,
): GestureClassification {
  if (samples.length < 3) {
    return {
      command: { type: 'none' },
      label: 'In ascolto…',
      amplitude: 1,
      suggestedDynamic: 'mf',
    };
  }

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const s of samples) {
    if (s.x < minX) minX = s.x;
    if (s.x > maxX) maxX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.y > maxY) maxY = s.y;
  }

  const spanX = maxX - minX;
  const spanY = maxY - minY;
  const amplitude = Math.max(0.35, Math.min(1.4, (spanX + spanY) * 0.95));
  const suggestedDynamic = amplitudeToDynamic(amplitude);

  const recent = samples.slice(-4);
  const first = recent[0];
  const last = recent[recent.length - 1];
  const dt = Math.max(16, last.t - first.t);
  const vx = (last.x - first.x) / (dt / 1000);
  const vy = (last.y - first.y) / (dt / 1000);

  if (nowMs - lastCommandMs < cooldownMs) {
    return {
      command: { type: 'none' },
      label: labelForDynamic(suggestedDynamic),
      amplitude,
      suggestedDynamic,
    };
  }

  // Sharp wide horizontal sweep at chest height => cut-off / stop gesture
  if (Math.abs(vx) > 2.9 && spanX > 0.95 && spanY < 0.35 && Math.abs(last.y) < 0.45) {
    return {
      command: { type: 'stop' },
      label: 'Taglio (Stop)',
      amplitude,
      suggestedDynamic,
    };
  }

  // Fast downward flick => beat accent / downbeat
  if (vy < -1.85 && last.y < 0.15) {
    const strength = Math.max(0.3, Math.min(1.0, Math.abs(vy) / 4.2));
    return {
      command: { type: 'downbeat', strength },
      label: strength > 0.72 ? 'Accento forte' : 'Battuta',
      amplitude,
      suggestedDynamic,
    };
  }

  // Clear upward sweep => upbeat preparation
  if (vy > 1.75 && last.y > 0.25) {
    return {
      command: { type: 'preparation' },
      label: 'Preparazione',
      amplitude,
      suggestedDynamic,
    };
  }

  // Directed cue toward orchestra seating arc (holding/pushing into a quadrant)
  if (spanX + spanY > 0.25 && last.y > 0.05) {
    const section = azimuthToSection(last.x, last.y);
    if (section && (Math.abs(last.x) > 0.6 || last.y > 0.68)) {
      return {
        command: { type: 'cue', section },
        label: `Ingresso ${sectionItalianName(section)}`,
        amplitude,
        suggestedDynamic,
      };
    }
  }

  return {
    command: { type: 'none' },
    label: labelForDynamic(suggestedDynamic),
    amplitude,
    suggestedDynamic,
  };
}

export function amplitudeToDynamic(amplitude: number): DynamicMark {
  if (amplitude < 0.48) return 'pp';
  if (amplitude < 0.64) return 'p';
  if (amplitude < 0.8) return 'mp';
  if (amplitude < 0.98) return 'mf';
  if (amplitude < 1.18) return 'f';
  return 'ff';
}

export function azimuthToSection(x: number, y: number): SectionFamily | null {
  if (x < -0.68 && y < 0.42) return 'additional'; // Harp / Piano on left wing
  if (x < -0.26 && y < 0.58) return 'strings'; // Violin I / II front left
  if (y >= 0.62 && x < -0.2) return 'percussion'; // Timpani rear left
  if (y >= 0.62 && x >= -0.2) return 'brass'; // Brass rear center-right
  if (x >= -0.26 && x <= 0.32 && y >= 0.28) return 'woodwinds'; // Woodwinds center
  if (x > 0.32) return 'strings'; // Viola / Cello / Bass right
  return null;
}

function sectionItalianName(section: SectionFamily): string {
  switch (section) {
    case 'strings': return 'Archi';
    case 'woodwinds': return 'Legni';
    case 'brass': return 'Ottoni';
    case 'percussion': return 'Percussioni';
    case 'additional': return 'Pianoforte/Arpa';
  }
}

function labelForDynamic(d: DynamicMark): string {
  switch (d) {
    case 'pp': return 'Gesto contenuto (pp)';
    case 'p': return 'Piano (p)';
    case 'mp': return 'Mezzo piano (mp)';
    case 'mf': return 'Mezzo forte (mf)';
    case 'f': return 'Gesto ampio (f)';
    case 'ff': return 'Fortissimo (ff)';
  }
}
