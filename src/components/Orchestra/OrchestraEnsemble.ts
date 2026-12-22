import * as THREE from 'three';
import type { OrchestraMaterials } from '../Stage/materials';
import { buildOrchestraLayout, type OrchestraSeat } from './stageLayout';
import { createCello, createDoubleBass, createViolin, type AnimatedInstrumentHandle } from './Instruments/Strings';
import { createBassoon, createFlute, createOboeOrClarinet } from './Instruments/Woodwinds';
import { createFrenchHorn, createTrombone, createTrumpet, createTuba } from './Instruments/Brass';
import {
  createBassDrum,
  createCymbals,
  createSnareDrum,
  createTimpaniSet,
  createTriangle,
  createTubularBells,
} from './Instruments/Percussion';
import { createCelesta, createConcertHarp, createGrandPiano } from './Instruments/Additional';
import type { InstrumentId, LivePerformanceBus, SectionFamily } from '../../types/orchestra';

interface MountedInstrument {
  seat: OrchestraSeat;
  handle: AnimatedInstrumentHandle;
  phaseOffset: number;
  cueRing: THREE.Mesh;
}

function buildInstrumentForSeat(seat: OrchestraSeat, mats: OrchestraMaterials): AnimatedInstrumentHandle {
  switch (seat.instrument) {
    case 'violin1':
    case 'violin2':
      return createViolin(mats, false);
    case 'viola':
      return createViolin(mats, true);
    case 'cello':
      return createCello(mats);
    case 'bass':
      return createDoubleBass(mats);
    case 'flute':
      return createFlute(mats);
    case 'oboe':
      return createOboeOrClarinet(mats, 'oboe');
    case 'clarinet':
      return createOboeOrClarinet(mats, 'clarinet');
    case 'bassoon':
      return createBassoon(mats);
    case 'horn':
      return createFrenchHorn(mats);
    case 'trumpet':
      return createTrumpet(mats);
    case 'trombone':
      return createTrombone(mats);
    case 'tuba':
      return createTuba(mats);
    case 'timpani':
      return createTimpaniSet(mats);
    case 'bassDrum':
      return createBassDrum(mats);
    case 'snare':
      return createSnareDrum(mats);
    case 'cymbals':
      return createCymbals(mats);
    case 'tubularBells':
      return createTubularBells(mats);
    case 'triangle':
      return createTriangle(mats);
    case 'harp':
      return createConcertHarp(mats);
    case 'piano':
      return createGrandPiano(mats);
    case 'celesta':
      return createCelesta(mats);
  }
}

export function buildOrchestraEnsemble(mats: OrchestraMaterials): {
  group: THREE.Group;
  update: (bus: LivePerformanceBus, dt: number, nowMs: number, muted: Record<SectionFamily, boolean>) => void;
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'OrchestraEnsemble';
  const seats = buildOrchestraLayout();
  const instruments: MountedInstrument[] = [];
  const sharedRingGeo = new THREE.RingGeometry(0.42, 0.52, 24);
  sharedRingGeo.rotateX(-Math.PI / 2);

  // Soft radial contact shadow texture beneath levitating & grounded instruments
  const shCanvas = document.createElement('canvas');
  shCanvas.width = 128;
  shCanvas.height = 128;
  const sctx = shCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(64, 64, 6, 64, 64, 62);
  sg.addColorStop(0, 'rgba(10, 5, 2, 0.55)');
  sg.addColorStop(0.45, 'rgba(10, 5, 2, 0.24)');
  sg.addColorStop(1, 'rgba(10, 5, 2, 0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 128, 128);
  const softShadowTex = new THREE.CanvasTexture(shCanvas);

  // Scale adjustments so levitating strings, woodwinds, and especially brass read prominently
  const INSTRUMENT_SCALE: Partial<Record<InstrumentId, number>> = {
    violin1: 1.4,
    violin2: 1.4,
    viola: 1.38,
    flute: 1.52,
    oboe: 1.42,
    clarinet: 1.42,
    bassoon: 1.22,
    trumpet: 1.75,
    horn: 1.34,
    trombone: 1.52,
    tuba: 1.44,
    harp: 1.15,
  };

  seats.forEach((seat, idx) => {
    const unit = new THREE.Group();
    unit.position.set(seat.x, seat.y, seat.z);
    unit.rotation.y = seat.yaw;

    // Soft radial ambient-occlusion shadow directly beneath each instrument
    const shadowRadius =
      seat.instrument === 'piano'
        ? 1.9
        : seat.instrument === 'timpani'
          ? 1.45
          : seat.family === 'brass'
            ? 0.72
            : 0.58;
    const shadowGeo = new THREE.PlaneGeometry(shadowRadius * 2, shadowRadius * 2);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: softShadowTex,
      transparent: true,
      opacity: seat.instrument === 'piano' || seat.instrument === 'harp' ? 0.68 : 0.48,
      depthWrite: false,
    });
    const contactShadow = new THREE.Mesh(shadowGeo, shadowMat);
    contactShadow.position.y = 0.015;
    unit.add(contactShadow);

    // Subtle golden floor cue ring (lights up when conductor cues this section)
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf4c45d,
      transparent: true,
      opacity: 0.0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const cueRing = new THREE.Mesh(sharedRingGeo, ringMat);
    cueRing.position.y = 0.025;
    unit.add(cueRing);

    // Pure autonomous 3D instrument — NO chairs, NO music stands, NO musicians
    const handle = buildInstrumentForSeat(seat, mats);
    const sc = INSTRUMENT_SCALE[seat.instrument];
    if (sc) {
      handle.group.scale.setScalar(sc);
    }
    unit.add(handle.group);

    group.add(unit);
    instruments.push({
      seat,
      handle,
      phaseOffset: (idx * 0.137) % 1,
      cueRing,
    });
  });

  const update = (
    bus: LivePerformanceBus,
    dt: number,
    nowMs: number,
    muted: Record<SectionFamily, boolean>,
  ) => {
    const isPlaying = bus.isPlaying;
    const cued = bus.cuedSection && nowMs < bus.cuedSectionUntil ? bus.cuedSection : null;

    // Decay instrument energy envelopes cleanly
    Object.values(bus.instruments).forEach((inst) => {
      inst.energy = Math.max(0, inst.energy - dt * (isPlaying ? 1.55 : 2.8));
    });

    for (let i = 0; i < instruments.length; i++) {
      const item = instruments[i];
      const act = bus.instruments[item.seat.instrument];
      const isMuted = muted[item.seat.family];
      const energy = isPlaying && !isMuted ? act.energy : 0;

      // Synchronized bow/valve/slide/key phase driven directly by musical beat progress
      const bowPhase = isPlaying
        ? (bus.currentBeat * 0.5 + item.phaseOffset * 0.18) % 1
        : 0;

      item.handle.update(energy, bowPhase, act.bowDir, act.lastMidi, nowMs);

      // Gentle alive levitation bob & roll layered cleanly on outer handle group
      const sway = Math.sin(nowMs * 0.0026 + item.phaseOffset * 6.28);
      if (item.seat.family === 'strings' || item.seat.family === 'woodwinds' || item.seat.family === 'brass') {
        item.handle.group.position.y = sway * (0.014 + energy * 0.02);
        item.handle.group.rotation.z = sway * (energy * 0.022);
      }

      // Golden floor cue ring illuminates the active cued section
      const ringMat = item.cueRing.material as THREE.MeshBasicMaterial;
      const targetOpacity = cued === item.seat.family ? 0.62 : 0;
      ringMat.opacity += (targetOpacity - ringMat.opacity) * Math.min(1, dt * 6);
    }
  };

  const dispose = () => {
    sharedRingGeo.dispose();
    softShadowTex.dispose();
  };

  return { group, update, dispose };
}
