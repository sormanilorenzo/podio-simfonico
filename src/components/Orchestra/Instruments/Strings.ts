import * as THREE from 'three';
import type { OrchestraMaterials } from '../../Stage/materials';

export interface AnimatedInstrumentHandle {
  group: THREE.Group;
  update: (energy: number, bowPhase: number, bowDir: number, midi: number, nowMs: number) => void;
}

/** Builds an authentic hourglass bowed-string body shape (C-bouts, upper/lower bouts). */
function createViolinBodyShape(scale: number): THREE.Shape {
  const s = new THREE.Shape();
  const wLower = 0.105 * scale;
  const wWaist = 0.056 * scale;
  const wUpper = 0.082 * scale;
  const h = 0.36 * scale;

  s.moveTo(0, -h * 0.5);
  s.bezierCurveTo(wLower * 1.12, -h * 0.5, wLower * 1.15, -h * 0.18, wWaist, -h * 0.06);
  s.bezierCurveTo(wWaist * 0.78, 0.0, wWaist * 0.85, h * 0.09, wUpper * 1.04, h * 0.18);
  s.bezierCurveTo(wUpper * 1.1, h * 0.38, wUpper * 0.68, h * 0.5, 0, h * 0.5);
  s.bezierCurveTo(-wUpper * 0.68, h * 0.5, -wUpper * 1.1, h * 0.38, -wUpper * 1.04, h * 0.18);
  s.bezierCurveTo(-wWaist * 0.85, h * 0.09, -wWaist * 0.78, 0.0, -wWaist, -h * 0.06);
  s.bezierCurveTo(-wLower * 1.15, -h * 0.18, -wLower * 1.12, -h * 0.5, 0, -h * 0.5);
  return s;
}

function buildBow(mats: OrchestraMaterials, length: number): THREE.Group {
  const bow = new THREE.Group();
  const stick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.0055, length, 6),
    mats.darkRosewood,
  );
  stick.rotation.z = Math.PI / 2;
  stick.position.set(0, 0.012, 0);
  bow.add(stick);

  const frog = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.02, 0.012), mats.ebony);
  frog.position.set(-length * 0.45, 0.006, 0);
  bow.add(frog);

  const hair = new THREE.Mesh(new THREE.BoxGeometry(length * 0.88, 0.004, 0.007), mats.horsehair);
  hair.position.set(0.015, 0.0, 0);
  bow.add(hair);

  const tip = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.016, 0.009), mats.ivoryKey);
  tip.position.set(length * 0.46, 0.007, 0);
  bow.add(tip);

  return bow;
}

function buildBowedStringBody(
  mats: OrchestraMaterials,
  bodyMat: THREE.Material,
  scale: number,
  options: { endpinLength?: number; hasChinrest?: boolean },
): { instrument: THREE.Group; bow: THREE.Group } {
  const instrument = new THREE.Group();
  const bodyShape = createViolinBodyShape(scale);
  const depth = 0.04 * scale;

  const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.011 * scale,
    bevelSize: 0.008 * scale,
    bevelSegments: 3,
  });
  bodyGeo.translate(0, 0, -depth / 2);
  const body = new THREE.Mesh(bodyGeo, bodyMat);
  body.castShadow = true;
  instrument.add(body);

  // Classic F-holes inlaid on spruce belly
  [-0.036 * scale, 0.036 * scale].forEach((fx) => {
    const fHole = new THREE.Mesh(
      new THREE.BoxGeometry(0.008 * scale, 0.095 * scale, 0.006 * scale),
      mats.ebony,
    );
    fHole.position.set(fx, -0.02 * scale, depth * 0.5 + 0.011 * scale);
    fHole.rotation.z = fx < 0 ? -0.14 : 0.14;
    instrument.add(fHole);
  });

  // Neck + ebony fingerboard
  const neckLen = 0.25 * scale;
  const neck = new THREE.Mesh(
    new THREE.BoxGeometry(0.026 * scale, neckLen, 0.022 * scale),
    mats.riserWood,
  );
  neck.position.set(0, 0.18 * scale + neckLen * 0.5, 0.004 * scale);
  instrument.add(neck);

  const fingerboard = new THREE.Mesh(
    new THREE.BoxGeometry(0.03 * scale, 0.27 * scale, 0.009 * scale),
    mats.ebony,
  );
  fingerboard.position.set(0, 0.21 * scale, depth * 0.5 + 0.014 * scale);
  instrument.add(fingerboard);

  // Pegbox + carved scroll spiral
  const pegbox = new THREE.Mesh(
    new THREE.BoxGeometry(0.025 * scale, 0.072 * scale, 0.024 * scale),
    bodyMat,
  );
  pegbox.position.set(0, 0.18 * scale + neckLen + 0.032 * scale, 0.006 * scale);
  instrument.add(pegbox);

  const scrollCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.0, 0),
    new THREE.Vector3(0, 0.028 * scale, 0.015 * scale),
    new THREE.Vector3(0, 0.044 * scale, -0.005 * scale),
    new THREE.Vector3(0, 0.026 * scale, -0.02 * scale),
    new THREE.Vector3(0, 0.018 * scale, -0.004 * scale),
  ]);
  const scroll = new THREE.Mesh(
    new THREE.TubeGeometry(scrollCurve, 16, 0.009 * scale, 8, false),
    bodyMat,
  );
  scroll.position.set(0, 0.18 * scale + neckLen + 0.068 * scale, 0.006 * scale);
  instrument.add(scroll);

  // 4 Tuning pegs
  [-1, 1].forEach((side) => {
    [0.014, 0.034].forEach((py, idx) => {
      const peg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.005 * scale, 0.004 * scale, 0.045 * scale, 6),
        mats.ebony,
      );
      peg.rotation.z = Math.PI / 2;
      peg.position.set(
        side * 0.022 * scale,
        0.18 * scale + neckLen + (py + idx * 0.012) * scale,
        0.006 * scale,
      );
      instrument.add(peg);
    });
  });

  // Tailpiece, carved bridge & optional chinrest
  const tailpiece = new THREE.Mesh(
    new THREE.BoxGeometry(0.036 * scale, 0.11 * scale, 0.008 * scale),
    mats.ebony,
  );
  tailpiece.position.set(0, -0.11 * scale, depth * 0.5 + 0.015 * scale);
  instrument.add(tailpiece);

  const bridge = new THREE.Mesh(
    new THREE.BoxGeometry(0.042 * scale, 0.008 * scale, 0.028 * scale),
    mats.riserWood,
  );
  bridge.position.set(0, -0.015 * scale, depth * 0.5 + 0.02 * scale);
  instrument.add(bridge);

  if (options.hasChinrest) {
    const chinrest = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042 * scale, 0.038 * scale, 0.014 * scale, 12),
      mats.ebony,
    );
    chinrest.rotation.x = Math.PI / 2;
    chinrest.position.set(0.038 * scale, -0.135 * scale, depth * 0.5 + 0.018 * scale);
    instrument.add(chinrest);
  }

  // 4 gleaming steel strings spanning bridge to pegbox
  const stringGeo = new THREE.CylinderGeometry(0.0014 * scale, 0.0014 * scale, 0.44 * scale, 4);
  [-0.012, -0.004, 0.004, 0.012].forEach((sx) => {
    const str = new THREE.Mesh(stringGeo, mats.silverPlate);
    str.position.set(sx * scale, 0.12 * scale, depth * 0.5 + 0.028 * scale);
    instrument.add(str);
  });

  // Optional endpin (cello / double bass resting on floor)
  if (options.endpinLength) {
    const endpin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.006 * scale, 0.004 * scale, options.endpinLength, 8),
      mats.chrome,
    );
    endpin.position.set(0, -0.18 * scale - options.endpinLength / 2, 0);
    instrument.add(endpin);
  }

  const bow = buildBow(mats, 0.66 * Math.min(1.45, Math.max(0.85, scale * 0.9)));
  bow.position.set(0, 0.02 * scale, depth * 0.5 + 0.038 * scale);
  instrument.add(bow);

  return { instrument, bow };
}

export function createViolin(mats: OrchestraMaterials, isViola = false): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const scale = isViola ? 1.14 : 1.0;
  const { instrument, bow } = buildBowedStringBody(
    mats,
    isViola ? mats.violaMahogany : mats.violinSpruce,
    scale,
    { hasChinrest: true },
  );
  // Levitating gracefully above the stage facing the conductor (+Z)
  const baseY = 0.68 * scale;
  instrument.position.set(0, baseY, 0);
  instrument.rotation.set(-0.18, 0, 0);
  group.add(instrument);

  const bowBaseX = bow.position.x;
  return {
    group,
    update: (energy, bowPhase, bowDir, _midi, nowMs) => {
      const stroke = Math.sin(bowPhase * Math.PI * 2) * (0.14 + energy * 0.14) * bowDir;
      bow.position.x = bowBaseX + (energy > 0.03 ? stroke : 0.04);
      bow.rotation.z = energy > 0.03 ? Math.sin(nowMs * 0.004) * 0.045 : -0.08;
      instrument.position.y = baseY + Math.sin(nowMs * 0.0022) * 0.04;
      instrument.rotation.x = -0.18 - energy * 0.05;
    },
  };
}

export function createCello(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const { instrument, bow } = buildBowedStringBody(mats, mats.celloAmber, 1.88, {
    endpinLength: 0.34,
  });
  // Levitating upright cello facing conductor above stage floor
  const baseY = 0.96;
  instrument.position.set(0, baseY, 0);
  instrument.rotation.set(-0.1, 0, 0);
  group.add(instrument);

  return {
    group,
    update: (energy, bowPhase, bowDir, _midi, nowMs) => {
      const stroke = Math.sin(bowPhase * Math.PI * 2) * (0.2 + energy * 0.18) * bowDir;
      bow.position.x = energy > 0.03 ? stroke : 0.06;
      bow.position.y = 0.02 + Math.cos(bowPhase * Math.PI) * 0.02 * energy;
      instrument.position.y = baseY + Math.sin(nowMs * 0.0019 + 1.2) * 0.04;
      instrument.rotation.x = -0.1 + Math.sin(bowPhase * Math.PI * 2) * 0.015 * energy;
    },
  };
}

export function createDoubleBass(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const { instrument, bow } = buildBowedStringBody(mats, mats.bassChestnut, 2.55, {
    endpinLength: 0.38,
  });
  // Levitating towering double bass facing conductor
  const baseY = 1.06;
  instrument.position.set(0, baseY, 0);
  instrument.rotation.set(-0.07, 0, 0);
  group.add(instrument);

  return {
    group,
    update: (energy, bowPhase, bowDir, _midi, nowMs) => {
      const stroke = Math.sin(bowPhase * Math.PI * 2) * (0.22 + energy * 0.2) * bowDir;
      bow.position.x = energy > 0.03 ? stroke : 0.08;
      instrument.position.y = baseY + Math.sin(nowMs * 0.0017 + 2.1) * 0.035;
      instrument.rotation.x = -0.07 + energy * 0.02;
    },
  };
}
