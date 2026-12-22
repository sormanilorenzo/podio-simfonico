import { STAGE_CENTER_Z, RISER_HEIGHTS } from '../Stage/ConcertHall';
import type { InstrumentId, SectionFamily } from '../../types/orchestra';

export interface OrchestraSeat {
  id: string;
  instrument: InstrumentId;
  family: SectionFamily;
  x: number;
  y: number; // stage/riser surface height
  z: number;
  yaw: number; // facing conductor at (0, *, 5.5)
  needsStand: boolean;
  needsChair: boolean;
  standing?: boolean;
}

export const CONDUCTOR_POS = { x: 0, y: 0.28, z: STAGE_CENTER_Z + 4.35 };

function faceConductor(x: number, z: number): number {
  return Math.atan2(CONDUCTOR_POS.x - x, CONDUCTOR_POS.z - z);
}

function arcSeat(
  id: string,
  instrument: InstrumentId,
  family: SectionFamily,
  radius: number,
  angleDeg: number, // 0 = right (+X), 90 = center back (-Z), 180 = left (-X)
  riserLevel: 0 | 1 | 2 | 3,
  options: { needsStand?: boolean; needsChair?: boolean; standing?: boolean } = {},
): OrchestraSeat {
  const rad = (angleDeg * Math.PI) / 180;
  const x = Math.cos(rad) * radius;
  const z = STAGE_CENTER_Z - Math.sin(rad) * radius;
  return {
    id,
    instrument,
    family,
    x,
    y: RISER_HEIGHTS[riserLevel],
    z,
    yaw: faceConductor(x, z),
    needsStand: options.needsStand ?? true,
    needsChair: options.needsChair ?? true,
    standing: options.standing ?? false,
  };
}

/**
 * Authentic American/European symphonic seating plan across 4 elevated arcs.
 */
export function buildOrchestraLayout(): OrchestraSeat[] {
  const seats: OrchestraSeat[] = [];

  // --- STRINGS (Floor level y = 0) ---
  // Primi Violini (front left) - 8 musicians
  [168, 154, 140, 126].forEach((ang, i) => seats.push(arcSeat(`v1-a-${i}`, 'violin1', 'strings', 3.25, ang, 0)));
  [164, 150, 136, 122].forEach((ang, i) => seats.push(arcSeat(`v1-b-${i}`, 'violin1', 'strings', 4.65, ang, 0)));

  // Secondi Violini (center-left) - 6 musicians
  [112, 99, 86].forEach((ang, i) => seats.push(arcSeat(`v2-a-${i}`, 'violin2', 'strings', 3.25, ang, 0)));
  [108, 96, 84].forEach((ang, i) => seats.push(arcSeat(`v2-b-${i}`, 'violin2', 'strings', 4.65, ang, 0)));

  // Viole (center-right) - 6 musicians
  [72, 59, 46].forEach((ang, i) => seats.push(arcSeat(`va-a-${i}`, 'viola', 'strings', 3.25, ang, 0)));
  [68, 56, 44].forEach((ang, i) => seats.push(arcSeat(`va-b-${i}`, 'viola', 'strings', 4.65, ang, 0)));

  // Violoncelli (front right) - 5 musicians
  [30, 16, 4].forEach((ang, i) => seats.push(arcSeat(`vc-a-${i}`, 'cello', 'strings', 3.5, ang, 0)));
  [28, 14].forEach((ang, i) => seats.push(arcSeat(`vc-b-${i}`, 'cello', 'strings', 4.95, ang, 0)));

  // Contrabbassi (far right arc, riser 1, standing!) - 4 musicians
  [30, 21, 12, 3].forEach((ang, i) =>
    seats.push(arcSeat(`db-${i}`, 'bass', 'strings', 6.55, ang, 1, { standing: true, needsChair: false })),
  );

  // --- WOODWINDS (Riser 1, y = 0.34, center) ---
  [112, 104, 96].forEach((ang, i) => seats.push(arcSeat(`fl-${i}`, 'flute', 'woodwinds', 6.35, ang, 1)));
  [86, 78, 70].forEach((ang, i) => seats.push(arcSeat(`ob-${i}`, 'oboe', 'woodwinds', 6.35, ang, 1)));
  [114, 105, 96].forEach((ang, i) => seats.push(arcSeat(`cl-${i}`, 'clarinet', 'woodwinds', 7.9, ang, 2)));
  [84, 75, 66].forEach((ang, i) => seats.push(arcSeat(`bn-${i}`, 'bassoon', 'woodwinds', 7.9, ang, 2)));

  // --- BRASS (Riser 2, y = 0.68) ---
  // Corni francesi (left-center)
  [150, 140.5, 131, 121.5].forEach((ang, i) => seats.push(arcSeat(`hn-${i}`, 'horn', 'brass', 8.35, ang, 2)));
  // Trombe (center-back, clearly framed in the open center gap!)
  [104, 90, 76].forEach((ang, i) => seats.push(arcSeat(`tp-${i}`, 'trumpet', 'brass', 9.45, ang, 3)));
  // Tromboni (right-center)
  [66, 57, 48].forEach((ang, i) => seats.push(arcSeat(`tb-${i}`, 'trombone', 'brass', 8.35, ang, 2)));
  // Tuba (right wing of brass)
  seats.push(arcSeat('tuba-0', 'tuba', 'brass', 8.4, 38, 2));

  // --- PERCUSSION (Riser 3, y = 1.02, rear panoramic row) ---
  seats.push(arcSeat('timp-0', 'timpani', 'percussion', 10.2, 128, 3, { needsStand: true, needsChair: false, standing: true }));
  seats.push(arcSeat('bd-0', 'bassDrum', 'percussion', 10.35, 112, 3, { needsStand: false, needsChair: false, standing: true }));
  seats.push(arcSeat('sn-0', 'snare', 'percussion', 10.15, 70, 3, { needsStand: false, needsChair: false, standing: true }));
  seats.push(arcSeat('cym-0', 'cymbals', 'percussion', 10.35, 58, 3, { needsStand: false, needsChair: false, standing: true }));
  seats.push(arcSeat('tbells-0', 'tubularBells', 'percussion', 10.55, 45, 3, { needsStand: false, needsChair: false, standing: true }));
  seats.push(arcSeat('tri-0', 'triangle', 'percussion', 9.85, 51, 3, { needsStand: false, needsChair: false, standing: true }));

  // --- ADDITIONAL / KEYBOARDS & HARP (Left wing stage apron & riser 1, cleanly separated) ---
  seats.push(arcSeat('harp-0', 'harp', 'additional', 5.95, 160, 1, { needsStand: false, needsChair: false }));
  seats.push(arcSeat('piano-0', 'piano', 'additional', 7.05, 176, 0, { needsStand: false, needsChair: false }));

  return seats;
}

/** Shared camera focus coordinates for Director, Cinematic, and Instrument close-up views. */
export const CAMERA_PRESETS = {
  director: {
    pos: { x: CONDUCTOR_POS.x, y: CONDUCTOR_POS.y + 1.78, z: CONDUCTOR_POS.z + 0.12 },
    target: { x: 0, y: 1.08, z: STAGE_CENTER_Z - 3.9 },
  },
  cinematic: {
    pos: { x: 10.8, y: 5.8, z: STAGE_CENTER_Z + 11.4 },
    target: { x: 0, y: 1.1, z: STAGE_CENTER_Z - 2.6 },
  },
  instrument: {
    strings: {
      pos: { x: -4.1, y: 1.65, z: STAGE_CENTER_Z + 2.35 },
      target: { x: -2.4, y: 0.92, z: STAGE_CENTER_Z - 1.6 },
    },
    woodwinds: {
      pos: { x: 0.0, y: 2.3, z: STAGE_CENTER_Z - 1.1 },
      target: { x: 0.0, y: 1.35, z: STAGE_CENTER_Z - 6.6 },
    },
    brass: {
      pos: { x: 1.5, y: 2.9, z: STAGE_CENTER_Z + 2.2 },
      target: { x: 0.8, y: 2.0, z: STAGE_CENTER_Z - 7.8 },
    },
    percussion: {
      pos: { x: -2.8, y: 3.1, z: STAGE_CENTER_Z - 3.2 },
      target: { x: -4.2, y: 1.75, z: STAGE_CENTER_Z - 8.2 },
    },
    piano_harp: {
      pos: { x: -3.2, y: 1.95, z: STAGE_CENTER_Z + 2.1 },
      target: { x: -6.3, y: 1.05, z: STAGE_CENTER_Z - 0.8 },
    },
  },
};
