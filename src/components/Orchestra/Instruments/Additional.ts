import * as THREE from 'three';
import type { OrchestraMaterials } from '../../Stage/materials';
import type { AnimatedInstrumentHandle } from './Strings';

export function createGrandPiano(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const piano = new THREE.Group();

  // Iconic asymmetrical concert grand S-curve body silhouette
  const rimShape = new THREE.Shape();
  rimShape.moveTo(-0.76, 0.0);
  rimShape.lineTo(0.76, 0.0);
  rimShape.lineTo(0.76, 0.85);
  rimShape.bezierCurveTo(0.76, 1.35, 0.34, 1.48, 0.22, 1.85);
  rimShape.bezierCurveTo(0.1, 2.22, -0.76, 2.22, -0.76, 1.65);
  rimShape.closePath();

  const bodyGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.28,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  bodyGeo.rotateX(-Math.PI / 2);
  const body = new THREE.Mesh(bodyGeo, mats.pianoGlossBlack);
  body.position.set(0, 0.68, 0.65);
  body.castShadow = true;
  body.receiveShadow = true;
  piano.add(body);

  // Golden cast-iron soundboard harp plate inside the open rim
  const boardGeo = new THREE.ExtrudeGeometry(rimShape, { depth: 0.04, bevelEnabled: false });
  boardGeo.rotateX(-Math.PI / 2);
  const board = new THREE.Mesh(boardGeo, mats.pianoSoundboard);
  board.scale.set(0.92, 1, 0.92);
  board.position.set(0, 0.96, 0.62);
  piano.add(board);

  // Gleaming diagonal piano strings stretched across golden plate
  for (let i = 0; i < 14; i++) {
    const strLen = 1.65 - Math.abs(i - 3) * 0.07;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, strLen, 4), mats.goldBrass);
    str.rotation.x = Math.PI / 2;
    str.rotation.z = -0.18;
    str.position.set(-0.56 + i * 0.088, 1.008, -0.25);
    piano.add(str);
  }

  // Propped open glossy grand lid angled dramatically toward the concert hall!
  const lidGeo = new THREE.ExtrudeGeometry(rimShape, {
    depth: 0.032,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.008,
    bevelSegments: 2,
  });
  lidGeo.rotateX(-Math.PI / 2);
  const lidPivot = new THREE.Group();
  lidPivot.position.set(-0.76, 0.985, 0.65);
  lidPivot.rotation.z = 0.56; // classic concert open stick angle
  const lidMesh = new THREE.Mesh(lidGeo, mats.pianoGlossBlack);
  lidMesh.position.set(0.76, 0, 0);
  lidMesh.castShadow = true;
  lidPivot.add(lidMesh);
  piano.add(lidPivot);

  // Brass lid prop stick
  const propStick = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.88, 8), mats.goldBrass);
  propStick.position.set(0.55, 1.38, 0.15);
  propStick.rotation.z = 0.24;
  piano.add(propStick);

  // Music desk behind keys
  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.26, 0.02), mats.pianoGlossBlack);
  desk.position.set(0, 1.12, 0.44);
  desk.rotation.x = -0.32;
  piano.add(desk);
  const score = new THREE.Mesh(new THREE.PlaneGeometry(0.52, 0.24), mats.sheetMusic);
  score.position.set(0, 1.13, 0.46);
  score.rotation.x = -0.32;
  piano.add(score);

  // Keyboard tray + animated individual ivory white & ebony black keys!
  const keyBed = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.11, 0.34), mats.pianoGlossBlack);
  keyBed.position.set(0, 0.72, 0.82);
  piano.add(keyBed);

  const whiteKeys: THREE.Mesh[] = [];
  const blackKeys: THREE.Mesh[] = [];
  const whiteCount = 28;
  const whiteW = 1.38 / whiteCount;
  for (let i = 0; i < whiteCount; i++) {
    const wk = new THREE.Mesh(
      new THREE.BoxGeometry(whiteW * 0.9, 0.025, 0.2),
      mats.ivoryKey,
    );
    wk.position.set(-0.69 + i * whiteW + whiteW * 0.5, 0.785, 0.88);
    piano.add(wk);
    whiteKeys.push(wk);

    const mod = i % 7;
    if (mod !== 2 && mod !== 6 && i < whiteCount - 1) {
      const bk = new THREE.Mesh(
        new THREE.BoxGeometry(whiteW * 0.56, 0.032, 0.125),
        mats.ebony,
      );
      bk.position.set(-0.69 + (i + 1) * whiteW, 0.8, 0.84);
      piano.add(bk);
      blackKeys.push(bk);
    }
  }

  // 3 Turned grand legs on brass caster wheels grounded flush on y=0
  [
    [-0.64, 0.56],
    [0.64, 0.56],
    [-0.22, -1.16],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.66, 12), mats.pianoGlossBlack);
    leg.position.set(lx, 0.35, lz);
    leg.castShadow = true;
    piano.add(leg);
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.04, 10), mats.goldBrass);
    caster.position.set(lx, 0.02, lz);
    piano.add(caster);
  });

  // Pedal lyre + 3 gleaming brass pedals
  const lyre = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.56, 0.06), mats.pianoGlossBlack);
  lyre.position.set(0, 0.38, 0.42);
  piano.add(lyre);
  [-0.06, 0, 0.06].forEach((px) => {
    const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.015, 0.11), mats.goldBrass);
    pedal.position.set(px, 0.11, 0.48);
    piano.add(pedal);
  });

  // Matching tufted concert bench in front of keys
  const bench = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.09, 0.38), mats.ebony);
  bench.position.set(0, 0.51, 1.38);
  piano.add(bench);
  [
    [-0.32, 1.24],
    [0.32, 1.24],
    [-0.32, 1.52],
    [0.32, 1.52],
  ].forEach(([bx, bz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.018, 0.48, 8), mats.pianoGlossBlack);
    leg.position.set(bx, 0.24, bz);
    piano.add(leg);
  });

  // Orient open lid outward toward conductor and audience!
  piano.rotation.y = -Math.PI * 0.34;
  group.add(piano);

  return {
    group,
    update: (energy, _bp, _dir, midi) => {
      whiteKeys.forEach((k, idx) => {
        const active = energy > 0.05 && ((idx + midi) % 7 === 0 || (idx + midi + 3) % 11 === 0);
        k.position.y = active ? 0.774 : 0.785;
      });
      blackKeys.forEach((k, idx) => {
        const active = energy > 0.08 && ((idx + midi) % 9 === 0);
        k.position.y = active ? 0.79 : 0.8;
      });
    },
  };
}

export function createConcertHarp(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const harp = new THREE.Group();

  // Ornate stepped pedestal base with 7 golden foot pedals grounded flush on stage y=0
  const baseBottom = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.33, 0.08, 24), mats.harpColumnGold);
  baseBottom.position.set(0, 0.04, 0);
  baseBottom.castShadow = true;
  harp.add(baseBottom);

  const baseTop = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.27, 0.09, 24), mats.harpColumnGold);
  baseTop.position.set(0, 0.125, 0);
  harp.add(baseTop);

  for (let p = 0; p < 7; p++) {
    const a = (p / 7) * Math.PI * 2;
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.014, 0.13), mats.brushedBrass);
    ped.position.set(Math.cos(a) * 0.27, 0.048, Math.sin(a) * 0.27);
    ped.rotation.y = -a + Math.PI / 2;
    harp.add(ped);
  }

  // Tall fluted gilded column rising vertically at front (+Z)
  const colBot = new THREE.Vector3(0, 0.14, 0.24);
  const colTop = new THREE.Vector3(0, 1.92, 0.24);
  const column = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.046, colTop.y - colBot.y, 18), mats.harpColumnGold);
  column.position.set(0, (colBot.y + colTop.y) * 0.5, colBot.z);
  column.castShadow = true;
  harp.add(column);

  // Fluted collar rings & classical gilded crown capital
  [0.24, 0.85, 1.56, 1.84].forEach((ry, i) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(i === 3 ? 0.056 : 0.044, 0.011, 8, 18),
      mats.goldBrass,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, ry, colBot.z);
    harp.add(ring);
  });

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.044, 0.16, 18), mats.harpColumnGold);
  crown.position.set(0, 1.96, colBot.z);
  harp.add(crown);

  // Tapered curved soundbox running cleanly along the rear diagonal from base (0,0.14,-0.06) to knee/shoulder (0,1.42,-0.58)
  const spineBottom = new THREE.Vector3(0, 0.14, -0.05);
  const spineTop = new THREE.Vector3(0, 1.44, -0.58);
  const spineDir = new THREE.Vector3().subVectors(spineTop, spineBottom);
  const spineLen = spineDir.length();
  const spineMid = new THREE.Vector3().addVectors(spineBottom, spineTop).multiplyScalar(0.5);
  const spineAngleX = Math.atan2(spineDir.z, spineDir.y); // negative = leaning toward -Z

  const soundboxGroup = new THREE.Group();
  soundboxGroup.position.copy(spineMid);
  soundboxGroup.rotation.x = spineAngleX;

  // Rounded semi-conical rosewood resonator shell on the back (-Z local)
  const shellGeo = new THREE.CylinderGeometry(0.058, 0.155, spineLen, 20, 1, false, Math.PI * 0.5, Math.PI);
  shellGeo.rotateY(Math.PI);
  const shell = new THREE.Mesh(shellGeo, mats.darkRosewood);
  shell.scale.set(1.0, 1.0, 1.05);
  shell.castShadow = true;
  soundboxGroup.add(shell);

  // Warm spruce flat tapered soundboard plate facing forward (+Z toward the strings!)
  const boardShape = new THREE.Shape();
  boardShape.moveTo(-0.155, -spineLen * 0.5);
  boardShape.lineTo(0.155, -spineLen * 0.5);
  boardShape.lineTo(0.058, spineLen * 0.5);
  boardShape.lineTo(-0.058, spineLen * 0.5);
  boardShape.closePath();
  const boardGeo = new THREE.ExtrudeGeometry(boardShape, {
    depth: 0.018,
    bevelEnabled: true,
    bevelThickness: 0.005,
    bevelSize: 0.004,
    bevelSegments: 2,
  });
  boardGeo.translate(0, 0, -0.009);
  const soundboard = new THREE.Mesh(boardGeo, mats.violinSpruce);
  soundboard.castShadow = true;
  soundboxGroup.add(soundboard);

  // Gold center string-rib strip inlaid along the front of the soundboard
  const ribGeo = new THREE.BoxGeometry(0.022, spineLen * 0.96, 0.014);
  const rib = new THREE.Mesh(ribGeo, mats.goldBrass);
  rib.position.set(0, 0, 0.014);
  soundboxGroup.add(rib);

  harp.add(soundboxGroup);

  // Gilded shoulder finial capping the top of the soundbox where it meets the neck
  const kneeCap = new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 12), mats.harpColumnGold);
  kneeCap.position.copy(spineTop);
  harp.add(kneeCap);

  // Sweeping gilded S-curve harmonic arch neck linking crown cleanly to kneeCap
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.9, colBot.z),
    new THREE.Vector3(0, 1.72, 0.02),
    new THREE.Vector3(0, 1.54, -0.26),
    new THREE.Vector3(0, 1.44, -0.58),
  ]);
  const neck = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 28, 0.034, 12, false), mats.harpColumnGold);
  neck.castShadow = true;
  harp.add(neck);

  // Fine brass action plate lining the lower edge of the harmonic curve
  const brassPlateCurve = new THREE.CatmullRomCurve3(
    neckCurve.getPoints(20).map((p) => new THREE.Vector3(0, p.y - 0.024, p.z)),
  );
  harp.add(new THREE.Mesh(new THREE.TubeGeometry(brassPlateCurve, 24, 0.014, 8, false), mats.brushedBrass));

  // 28 gleaming vertical strings snapped precisely from neck curve down to soundboard rib!
  const strings: THREE.Mesh[] = [];
  const stringCount = 28;
  for (let i = 0; i < stringCount; i++) {
    const t = 0.06 + (i / (stringCount - 1)) * 0.88;
    const topPt = neckCurve.getPoint(t);
    // Solve exact point on soundbox front line sharing topPt.z
    const u = Math.max(0.02, Math.min(0.96, (topPt.z - spineBottom.z) / (spineTop.z - spineBottom.z)));
    const botY = spineBottom.y + u * (spineTop.y - spineBottom.y);
    const height = topPt.y - 0.024 - botY;
    if (height <= 0.08) continue;

    // Traditional concert harp string colors: red C, dark blue/black F, golden-natural others
    const noteMod = i % 7;
    const mat = noteMod === 0 ? mats.velvetCrimson : noteMod === 3 ? mats.ebony : mats.harpString;
    const radius = 0.0022 + (1 - t) * 0.0014;
    const str = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, 6), mat);
    str.position.set(0, botY + height * 0.5, topPt.z);
    harp.add(str);
    strings.push(str);
  }

  harp.rotation.y = 0.55;
  group.add(harp);

  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      strings.forEach((s, idx) => {
        const plucked = energy > 0.06 && ((idx + midi) % 5 === 0);
        s.position.x = plucked ? Math.sin(nowMs * 0.06 + idx) * 0.007 * energy : 0;
      });
    },
  };
}

export function createCelesta(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const cel = new THREE.Group();

  const cabinet = new THREE.Mesh(new THREE.BoxGeometry(1.18, 1.12, 0.56), mats.darkRosewood);
  cabinet.position.set(0, 0.56, 0.3);
  cabinet.castShadow = true;
  cel.add(cabinet);

  // Decorative gilt acoustic grille panel on front upper cabinet
  const grille = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.32, 0.02), mats.goldBrass);
  grille.position.set(0, 0.9, 0.012);
  cel.add(grille);

  const keyLedge = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.09, 0.24), mats.darkRosewood);
  keyLedge.position.set(0, 0.72, 0.64);
  cel.add(keyLedge);

  const keys: THREE.Mesh[] = [];
  for (let i = 0; i < 18; i++) {
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.02, 0.14), mats.ivoryKey);
    k.position.set(-0.46 + i * 0.054, 0.772, 0.66);
    cel.add(k);
    keys.push(k);
  }

  const pedal = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.018, 0.1), mats.goldBrass);
  pedal.position.set(0, 0.08, 0.62);
  cel.add(pedal);

  group.add(cel);

  return {
    group,
    update: (energy, _bp, _dir, midi) => {
      keys.forEach((k, idx) => {
        const hit = energy > 0.06 && ((idx + midi) % 6 === 0);
        k.position.y = hit ? 0.762 : 0.772;
      });
    },
  };
}
