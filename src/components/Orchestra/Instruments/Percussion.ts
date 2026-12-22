import * as THREE from 'three';
import type { OrchestraMaterials } from '../../Stage/materials';
import type { AnimatedInstrumentHandle } from './Strings';

export function createTimpaniSet(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const drumSpecs = [
    { x: -0.98, z: 0.2, r: 0.44, h: 0.56, hoverY: 0.68 },
    { x: -0.32, z: 0.58, r: 0.39, h: 0.52, hoverY: 0.74 },
    { x: 0.36, z: 0.56, r: 0.35, h: 0.49, hoverY: 0.76 },
    { x: 0.96, z: 0.18, r: 0.31, h: 0.46, hoverY: 0.70 },
  ];

  // Parabolic hammered copper kettle profile
  const makeKettle = (r: number, h: number) => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      pts.push(new THREE.Vector2(Math.sin(t * Math.PI * 0.5) * r, (1 - Math.cos(t * Math.PI * 0.5)) * h));
    }
    return new THREE.LatheGeometry(pts, 32);
  };

  const drums: { mesh: THREE.Group; baseY: number; phase: number }[] = [];
  drumSpecs.forEach((d, idx) => {
    const drum = new THREE.Group();
    drum.position.set(d.x, d.hoverY, d.z);
    // Subtle forward tilt so the calfskin drumheads read clearly from the conductor podium
    drum.rotation.x = 0.14;

    const bowl = new THREE.Mesh(makeKettle(d.r, d.h), mats.copperHammered);
    bowl.castShadow = true;
    drum.add(bowl);

    // Calfskin drumhead
    const head = new THREE.Mesh(new THREE.CircleGeometry(d.r - 0.015, 32), mats.calfskinHead);
    head.rotation.x = -Math.PI / 2;
    head.position.set(0, d.h + 0.005, 0);
    head.receiveShadow = true;
    drum.add(head);

    // Brass tension counterhoop + tuning struts & lugs (NO floor legs/stands!)
    const rim = new THREE.Mesh(new THREE.TorusGeometry(d.r, 0.019, 10, 32), mats.goldBrass);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(0, d.h, 0);
    drum.add(rim);

    const lowerRing = new THREE.Mesh(new THREE.TorusGeometry(d.r * 0.58, 0.012, 8, 24), mats.brushedBrass);
    lowerRing.rotation.x = Math.PI / 2;
    lowerRing.position.set(0, d.h * 0.2, 0);
    drum.add(lowerRing);

    for (let l = 0; l < 6; l++) {
      const a = (l / 6) * Math.PI * 2;
      const lug = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, d.h * 0.42, 8), mats.chrome);
      lug.position.set(Math.cos(a) * (d.r + 0.014), d.h * 0.82, Math.sin(a) * (d.r + 0.014));
      drum.add(lug);

      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.01, 0.014), mats.brushedBrass);
      handle.position.set(Math.cos(a) * (d.r + 0.014), d.h + 0.032, Math.sin(a) * (d.r + 0.014));
      handle.rotation.y = -a;
      drum.add(handle);
    }

    // Small hovering felt mallets directly over the middle drums
    group.add(drum);
    drums.push({ mesh: drum, baseY: d.hoverY, phase: idx * 1.4 });
  });

  // Animated pair of felt timpani mallets levitating cleanly above the drums
  const mallets: THREE.Group[] = [];
  [-0.22, 0.24].forEach((mx) => {
    const m = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.008, 0.4, 8), mats.riserWood);
    shaft.rotation.x = Math.PI / 2;
    shaft.position.set(0, 0, 0.19);
    m.add(shaft);
    const felt = new THREE.Mesh(new THREE.SphereGeometry(0.036, 12, 12), mats.ivoryKey);
    felt.position.set(0, 0, 0.39);
    m.add(felt);
    m.position.set(mx, 1.46, 0.24);
    group.add(m);
    mallets.push(m);
  });

  return {
    group,
    update: (energy, _bp, _dir, _midi, nowMs) => {
      for (let i = 0; i < drums.length; i++) {
        drums[i].mesh.position.y =
          drums[i].baseY + Math.sin(nowMs * 0.002 + drums[i].phase) * (0.04 + energy * 0.03);
      }
      if (energy > 0.08) {
        const beatWave = Math.sin(nowMs * 0.022);
        mallets[0].rotation.x = 0.25 + beatWave * 0.5 * energy;
        mallets[1].rotation.x = 0.25 - beatWave * 0.5 * energy;
      } else {
        mallets[0].rotation.x = -0.15;
        mallets[1].rotation.x = -0.15;
      }
    },
  };
}

export function createBassDrum(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const drum = new THREE.Group();
  drum.position.set(0, 1.24, 0.26);

  // Giant double-headed orchestral bass drum levitating cleanly without any cradle/stand
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.5, 36), mats.darkRosewood);
  shell.rotation.z = Math.PI / 2;
  shell.castShadow = true;
  drum.add(shell);

  [-0.255, 0.255].forEach((hx) => {
    const head = new THREE.Mesh(new THREE.CircleGeometry(0.59, 34), mats.calfskinHead);
    head.rotation.y = hx > 0 ? Math.PI / 2 : -Math.PI / 2;
    head.position.set(hx, 0, 0);
    drum.add(head);

    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.615, 0.028, 10, 36), mats.goldBrass);
    hoop.rotation.y = Math.PI / 2;
    hoop.position.set(hx * 0.94, 0, 0);
    drum.add(hoop);
  });

  // 10 gleaming brass tension rods around shell circumference
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.48, 8), mats.brushedBrass);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, Math.cos(a) * 0.64, Math.sin(a) * 0.64);
    drum.add(rod);
  }

  // Slight elegant turn toward conductor so both shell and calfskin head read beautifully
  drum.rotation.y = -0.35;
  group.add(drum);

  const beater = new THREE.Group();
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.011, 0.38, 8), mats.darkRosewood);
  handle.position.set(0, 0.17, 0);
  beater.add(handle);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.072, 12, 12), mats.calfskinHead);
  head.position.set(0, 0.36, 0);
  beater.add(head);
  beater.position.set(0.46, 1.12, 0.36);
  group.add(beater);

  return {
    group,
    update: (energy, _bp, _dir, _midi, nowMs) => {
      drum.position.y = 1.24 + Math.sin(nowMs * 0.0018 + 0.8) * (0.045 + energy * 0.03);
      beater.position.y = drum.position.y - 0.12;
      beater.rotation.z = energy > 0.12 ? 0.52 * energy : -0.32;
    },
  };
}

export function createSnareDrum(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const drum = new THREE.Group();
  drum.position.set(0, 1.08, 0.28);
  drum.rotation.x = 0.28; // tilted gently toward conductor so batter head & brass shell gleam clearly

  // Rich brushed brass orchestral snare shell (no chrome blowout, NO stand/legs!)
  const shell = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.22, 32), mats.brushedBrass);
  shell.castShadow = true;
  drum.add(shell);

  // Top calfskin batter head & dark resonant rim hoops
  const topHead = new THREE.Mesh(new THREE.CircleGeometry(0.27, 32), mats.calfskinHead);
  topHead.rotation.x = -Math.PI / 2;
  topHead.position.set(0, 0.112, 0);
  drum.add(topHead);

  [-0.11, 0.11].forEach((hy) => {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.284, 0.015, 8, 32), mats.chrome);
    hoop.rotation.x = Math.PI / 2;
    hoop.position.set(0, hy, 0);
    drum.add(hoop);
  });

  // 8 vertical tension lugs around snare shell
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.23, 6), mats.chrome);
    rod.position.set(Math.cos(a) * 0.296, 0, Math.sin(a) * 0.296);
    drum.add(rod);
  }

  group.add(drum);

  // Hovering wooden drumsticks animated cleanly over the drumhead
  const sticks: THREE.Mesh[] = [];
  [-0.09, 0.09].forEach((sx) => {
    const st = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.38, 8), mats.riserWood);
    st.rotation.x = Math.PI / 2;
    st.position.set(sx, 0.26, -0.14);
    drum.add(st);
    sticks.push(st);
  });

  return {
    group,
    update: (energy, _bp, _dir, _midi, nowMs) => {
      drum.position.y = 1.08 + Math.sin(nowMs * 0.0024 + 2.1) * (0.045 + energy * 0.025);
      if (energy > 0.08) {
        sticks[0].rotation.x = Math.PI / 2 + Math.sin(nowMs * 0.036) * 0.34 * energy;
        sticks[1].rotation.x = Math.PI / 2 - Math.sin(nowMs * 0.036) * 0.34 * energy;
      } else {
        sticks[0].rotation.x = Math.PI / 2 - 0.12;
        sticks[1].rotation.x = Math.PI / 2 - 0.12;
      }
    },
  };
}

export function createCymbals(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();

  // Authentic thick orchestral Turkish bronze cymbal profile with domed bell & graceful bow
  const buildCymbalPlate = (radius: number): THREE.Group => {
    const plate = new THREE.Group();
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const t = i / 14;
      const r = t * radius;
      let y = 0;
      if (t < 0.22) {
        // Raised smooth bell dome
        y = 0.048 * Math.cos((t / 0.22) * Math.PI * 0.5) + 0.024;
      } else {
        // Graceful tapered bow curving downward to outer rim
        const b = (t - 0.22) / 0.78;
        y = 0.024 * Math.pow(1 - b, 1.35);
      }
      pts.push(new THREE.Vector2(r, y));
    }
    const geo = new THREE.LatheGeometry(pts, 40);
    const mesh = new THREE.Mesh(geo, mats.bronzeCymbal);
    mesh.castShadow = true;
    plate.add(mesh);

    // Classic leather grip strap loop on top of bell dome
    const strap = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 6, 14, Math.PI), mats.darkRosewood);
    strap.position.set(0, 0.068, 0);
    plate.add(strap);

    // Polished central bell grommet washer
    const grommet = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.012, 12), mats.ebony);
    grommet.position.set(0, 0.072, 0);
    plate.add(grommet);

    return plate;
  };

  // Levitating pair of orchestral crash cymbals angled cleanly toward conductor (NO pole/stand!)
  const pairGroup = new THREE.Group();
  pairGroup.position.set(-0.22, 1.24, 0.22);

  const leftPlate = buildCymbalPlate(0.32);
  leftPlate.rotation.z = -Math.PI / 2 + 0.12;
  leftPlate.rotation.y = 0.24;
  leftPlate.position.set(-0.14, 0, 0);
  pairGroup.add(leftPlate);

  const rightPlate = buildCymbalPlate(0.32);
  rightPlate.rotation.z = Math.PI / 2 - 0.12;
  rightPlate.rotation.y = -0.24;
  rightPlate.position.set(0.14, 0, 0);
  pairGroup.add(rightPlate);
  group.add(pairGroup);

  // Matching levitating suspended cymbal hovering slightly higher and tilted toward the camera
  const suspCymbal = buildCymbalPlate(0.34);
  suspCymbal.position.set(0.46, 1.48, 0.18);
  suspCymbal.rotation.set(0.28, 0, -0.08);
  group.add(suspCymbal);

  // Hovering yarn mallet for the suspended cymbal
  const mallet = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.006, 0.34, 8), mats.riserWood);
  shaft.rotation.z = Math.PI / 2;
  shaft.position.set(0.16, 0, 0);
  mallet.add(shaft);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 10), mats.ivoryKey);
  head.position.set(0, 0, 0);
  mallet.add(head);
  mallet.position.set(0.58, 1.66, 0.32);
  mallet.rotation.z = 0.35;
  group.add(mallet);

  return {
    group,
    update: (energy, _bp, _dir, _midi, nowMs) => {
      pairGroup.position.y = 1.24 + Math.sin(nowMs * 0.0022 + 1.1) * 0.04;
      suspCymbal.position.y = 1.48 + Math.sin(nowMs * 0.0025 + 2.7) * 0.04;

      const shimmer = Math.sin(nowMs * 0.028) * 0.11 * energy;
      suspCymbal.rotation.z = -0.08 + shimmer;
      mallet.rotation.z = 0.35 + Math.sin(nowMs * 0.018) * 0.25 * energy;

      // Dramatic crash motion bringing the two bronze plates closer together
      const sep = 0.14 - Math.min(0.095, energy * 0.1);
      leftPlate.position.x = -sep;
      rightPlate.position.x = sep;
      leftPlate.rotation.x = shimmer * 0.5;
      rightPlate.rotation.x = -shimmer * 0.5;
    },
  };
}

export function createTubularBells(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();

  // Steel chime rack grounded cleanly on stage y=0
  [-0.58, 0.58].forEach((rx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.02, 10), mats.brushedBrass);
    post.position.set(rx, 1.01, 0.12);
    group.add(post);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.055, 0.56), mats.ebony);
    foot.position.set(rx, 0.027, 0.12);
    group.add(foot);
  });
  const crossbar = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.065), mats.ebony);
  crossbar.position.set(0, 1.98, 0.12);
  group.add(crossbar);

  const tubes: THREE.Mesh[] = [];
  for (let i = 0; i < 12; i++) {
    const h = 1.56 - i * 0.055;
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, h, 12), mats.goldBrass);
    tube.position.set(-0.46 + i * 0.084, 1.94 - h / 2, 0.12);
    group.add(tube);
    tubes.push(tube);
  }

  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      tubes.forEach((t, idx) => {
        const hit = energy > 0.08 && ((midi + idx) % 12 === 0);
        t.rotation.x = hit ? Math.sin(nowMs * 0.024) * 0.08 * energy : 0;
      });
    },
  };
}

export function createTriangle(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const triGroup = new THREE.Group();
  triGroup.position.set(0, 1.38, 0.24);

  // Authentic thick brushed-steel concert triangle with rounded corners & open lower-right gap (NO stand!)
  const r = 0.26;
  const top = new THREE.Vector3(0, r * 0.96, 0);
  const bl = new THREE.Vector3(-r * 0.88, -r * 0.62, 0);
  const br = new THREE.Vector3(r * 0.88, -r * 0.62, 0);
  const gapEnd = new THREE.Vector3(r * 0.78, -r * 0.36, 0); // real acoustic open corner!

  const triCurve = new THREE.CatmullRomCurve3(
    [
      gapEnd,
      new THREE.Vector3(r * 0.42, r * 0.28, 0),
      top,
      new THREE.Vector3(-r * 0.45, r * 0.18, 0),
      bl,
      new THREE.Vector3(0, -r * 0.64, 0),
      br,
    ],
    false,
    'centripetal',
    0.18,
  );
  const triBar = new THREE.Mesh(
    new THREE.TubeGeometry(triCurve, 44, 0.017, 12, false),
    mats.silverPlate,
  );
  triBar.castShadow = true;
  triGroup.add(triBar);

  // Dark braided silk suspension cord loop & brass hook at top apex
  const loop = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.006, 6, 16), mats.ebony);
  loop.position.set(0, top.y + 0.032, 0);
  triGroup.add(loop);

  const clasp = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.04, 10), mats.goldBrass);
  clasp.position.set(0, top.y + 0.068, 0);
  triGroup.add(clasp);

  group.add(triGroup);

  // Matching sleek steel beater rod with dark wooden handle hovering beside the open edge
  const beater = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.006, 0.32, 10), mats.chrome);
  rod.rotation.z = Math.PI / 2;
  rod.position.set(0.06, 0, 0);
  beater.add(rod);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.09, 10), mats.darkRosewood);
  handle.rotation.z = Math.PI / 2;
  handle.position.set(0.24, 0, 0);
  beater.add(handle);
  beater.position.set(0.28, 1.24, 0.3);
  beater.rotation.z = -0.35;
  group.add(beater);

  return {
    group,
    update: (energy, _bp, _dir, _midi, nowMs) => {
      triGroup.position.y = 1.38 + Math.sin(nowMs * 0.0028 + 3.4) * 0.045;
      triGroup.rotation.y = Math.sin(nowMs * 0.032) * (0.04 + 0.22 * energy);
      beater.position.y = triGroup.position.y - 0.14;
      beater.position.x = 0.29 - energy * 0.1;
      beater.rotation.z = -0.35 + Math.sin(nowMs * 0.025) * 0.25 * energy;
    },
  };
}
