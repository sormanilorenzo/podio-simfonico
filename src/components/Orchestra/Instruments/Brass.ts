import * as THREE from 'three';
import type { OrchestraMaterials } from '../../Stage/materials';
import type { AnimatedInstrumentHandle } from './Strings';

function createFlaredBell(
  mats: OrchestraMaterials,
  startRadius: number,
  bellRadius: number,
  length: number,
  segments = 32,
  flarePower = 3.0,
): THREE.Mesh {
  const pts: THREE.Vector2[] = [];
  const steps = 18;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const r = startRadius + Math.pow(t, flarePower) * (bellRadius - startRadius);
    pts.push(new THREE.Vector2(r, t * length));
  }
  // Rolled brass bell rim bead for crisp specular highlight
  const lipR = bellRadius;
  pts.push(new THREE.Vector2(lipR + 0.005, length + 0.002));
  pts.push(new THREE.Vector2(lipR + 0.003, length + 0.008));
  pts.push(new THREE.Vector2(lipR - 0.004, length + 0.006));
  const geo = new THREE.LatheGeometry(pts, segments);
  const mesh = new THREE.Mesh(geo, mats.goldBrass);
  mesh.castShadow = true;
  return mesh;
}

/** Smooth variable-radius tube along a 3D curve (essential for conical brass bows & bell branches). */
function createTaperedTube(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusFn: (t: number) => number,
  material: THREE.Material,
): THREE.Mesh {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const r = radiusFn(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const v = (j / radialSegments) * Math.PI * 2;
      const sin = Math.sin(v);
      const cos = -Math.cos(v);
      positions.push(
        p.x + r * (cos * N.x + sin * B.x),
        p.y + r * (cos * N.y + sin * B.y),
        p.z + r * (cos * N.z + sin * B.z),
      );
      uvs.push(t, j / radialSegments);
    }
  }

  const row = radialSegments + 1;
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * row + j;
      const b = (i + 1) * row + j;
      const c = (i + 1) * row + (j + 1);
      const d = i * row + (j + 1);
      indices.push(a, b, d, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  return mesh;
}

/** Small rounded U-loop tuning slide oriented in XY plane. */
function addULoop(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  halfSpan: number,
  legLen: number,
  tubeR: number,
  rotZ: number,
  mat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = rotZ;

  const arc = new THREE.Mesh(new THREE.TorusGeometry(halfSpan, tubeR, 10, 18, Math.PI), mat);
  arc.position.set(0, legLen * 0.5, 0);
  g.add(arc);

  [-halfSpan, halfSpan].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, legLen, 10), mat);
    leg.position.set(lx, 0, 0);
    g.add(leg);
  });

  parent.add(g);
}

/** Full closed oval slide loop (top & bottom U-bends joined by parallel straight tubes) in XY plane. */
function addClosedLoop(
  parent: THREE.Object3D,
  x: number,
  y: number,
  z: number,
  halfSpan: number,
  straightLen: number,
  tubeR: number,
  rotZ: number,
  mat: THREE.Material,
): void {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.z = rotZ;

  const topArc = new THREE.Mesh(new THREE.TorusGeometry(halfSpan, tubeR, 10, 18, Math.PI), mat);
  topArc.position.set(0, straightLen * 0.5, 0);
  g.add(topArc);

  const botArc = new THREE.Mesh(new THREE.TorusGeometry(halfSpan, tubeR, 10, 18, Math.PI), mat);
  botArc.rotation.z = Math.PI;
  botArc.position.set(0, -straightLen * 0.5, 0);
  g.add(botArc);

  [-halfSpan, halfSpan].forEach((lx) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(tubeR, tubeR, straightLen, 10), mat);
    leg.position.set(lx, 0, 0);
    g.add(leg);
  });

  parent.add(g);
}

export function createTrumpet(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Main leadpipe & lower tuning return pipe
  const mainPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.56, 12), mats.goldBrass);
  mainPipe.rotation.x = Math.PI / 2;
  inst.add(mainPipe);

  const lowerPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.42, 12), mats.goldBrass);
  lowerPipe.rotation.x = Math.PI / 2;
  lowerPipe.position.set(0, -0.048, -0.02);
  inst.add(lowerPipe);

  // Curved front & rear tuning bows joining upper and lower pipes solidly
  const frontBow = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.012, 10, 16, Math.PI), mats.goldBrass);
  frontBow.rotation.y = Math.PI / 2;
  frontBow.position.set(0, -0.024, 0.19);
  inst.add(frontBow);

  const rearBow = new THREE.Mesh(new THREE.TorusGeometry(0.024, 0.012, 10, 16, Math.PI), mats.goldBrass);
  rearBow.rotation.y = -Math.PI / 2;
  rearBow.position.set(0, -0.024, -0.22);
  inst.add(rearBow);

  // Flared golden trumpet bell pointing STRAIGHT toward +Z (conductor!)
  const bell = createFlaredBell(mats, 0.015, 0.098, 0.25, 30);
  bell.rotation.x = Math.PI / 2;
  bell.position.set(0, 0.008, 0.18);
  inst.add(bell);

  // Silver mouthpiece receiver + mouthpiece
  const receiver = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.013, 0.036, 12), mats.brushedBrass);
  receiver.rotation.x = Math.PI / 2;
  receiver.position.set(0, 0, -0.27);
  inst.add(receiver);

  const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.006, 0.06, 10), mats.silverPlate);
  mp.rotation.x = Math.PI / 2;
  mp.position.set(0, 0.0, -0.315);
  inst.add(mp);

  // 3 Vertical piston valve casings connecting upper & lower pipes + animated silver caps
  const valves: THREE.Mesh[] = [];
  [-0.036, 0, 0.036].forEach((vz) => {
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.115, 12), mats.goldBrass);
    casing.position.set(0, -0.016, vz);
    inst.add(casing);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.024, 8), mats.silverPlate);
    stem.position.set(0, 0.045, vz);
    inst.add(stem);

    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.01, 0.014, 12), mats.silverPlate);
    button.position.set(0, 0.058, vz);
    inst.add(button);
    valves.push(button);
  });

  // Raised cleanly ABOVE the woodwind row and tilted distinctly UPWARD toward the hall!
  const baseY = 0.94;
  const basePitch = -0.38;
  inst.position.set(0, baseY, 0);
  inst.rotation.set(basePitch, 0, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let flow = 0;

  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.1) : 0;
      flow += (target - flow) * (target > flow ? 0.055 : 0.03);
      const p = nowMs * 0.0019 + seed;
      const sway = Math.sin(p);
      const breath = Math.cos(p * 0.95 + 0.9);
      const idleFloat = Math.sin(nowMs * 0.0013 + seed) * 0.018;

      inst.position.y = baseY + idleFloat + breath * 0.026 * flow;
      inst.position.x = sway * 0.018 * flow;
      inst.rotation.x = basePitch - flow * 0.03 + Math.cos(p * 0.8) * 0.045 * flow;
      inst.rotation.y = Math.sin(p * 0.55) * 0.045 * flow;
      inst.rotation.z = sway * 0.055 * flow;
      valves.forEach((v, idx) => {
        const pressed = energy > 0.05 && (((midi >> idx) & 1) === 1);
        v.position.y = pressed ? 0.046 : 0.058;
      });
    },
  };
}

export function createFrenchHorn(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Iconic double French horn silhouette built in the XY plane with ONE seamless curved bell flare (ZERO kink/seam!)
  const bellCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.08, -0.182, -0.008),
      new THREE.Vector3(-0.186, -0.082, -0.004),
      new THREE.Vector3(-0.195, 0.055, 0.0),
      new THREE.Vector3(-0.125, 0.168, 0.002),
      new THREE.Vector3(0.005, 0.196, 0.0),
      new THREE.Vector3(0.118, 0.145, -0.015),
      new THREE.Vector3(0.195, 0.032, -0.045),
      new THREE.Vector3(0.258, -0.042, -0.085),
      new THREE.Vector3(0.325, -0.068, -0.12),
      new THREE.Vector3(0.395, -0.062, -0.148),
      new THREE.Vector3(0.452, -0.036, -0.162),
    ],
    false,
    'centripetal',
  );
  inst.add(
    createTaperedTube(
      bellCurve,
      72,
      26,
      (t) => {
        if (t < 0.45) return 0.0145;
        const f = (t - 0.45) / 0.55;
        return 0.0145 + Math.pow(f, 2.75) * 0.148;
      },
      mats.goldBrass,
    ),
  );

  // Rolled brass bell rim bead perfectly aligned to the bell curve's end point & tangent!
  const bellEnd = bellCurve.getPointAt(1);
  const bellTan = bellCurve.getTangentAt(1).normalize();
  const bellRim = new THREE.Mesh(new THREE.TorusGeometry(0.162, 0.0055, 10, 36), mats.goldBrass);
  bellRim.position.copy(bellEnd);
  bellRim.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), bellTan);
  inst.add(bellRim);

  // Complete closed outer circular hoop wrapping solidly into the lower bell/rotors
  const outerHoops = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.0135, 12, 42), mats.goldBrass);
  outerHoops.position.set(-0.012, 0.002, -0.008);
  outerHoops.castShadow = true;
  inst.add(outerHoops);

  // Inner concentric double-horn wrap rings filling the circular silhouette cleanly
  const innerWrap1 = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.0105, 10, 36), mats.goldBrass);
  innerWrap1.position.set(-0.012, 0.004, -0.002);
  inst.add(innerWrap1);

  const innerWrap2 = new THREE.Mesh(new THREE.TorusGeometry(0.112, 0.0085, 10, 32), mats.brushedBrass);
  innerWrap2.position.set(-0.016, 0.008, 0.014);
  inst.add(innerWrap2);

  // Diagonal central rotary valve cluster (4 flat circular rotor caps + rear drums + key spatulas)
  const valveGroup = new THREE.Group();
  valveGroup.position.set(-0.042, 0.015, 0.02);
  valveGroup.rotation.z = -0.68;

  const rotorBar = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.042, 0.036), mats.brushedBrass);
  valveGroup.add(rotorBar);

  const spatulaMeshes: THREE.Mesh[] = [];
  for (let i = 0; i < 4; i++) {
    const vx = -0.06 + i * 0.04;
    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.044, 16), mats.goldBrass);
    drum.rotation.x = Math.PI / 2;
    drum.position.set(vx, 0, 0.0);
    valveGroup.add(drum);

    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.012, 16), mats.silverPlate);
    cap.rotation.x = Math.PI / 2;
    cap.position.set(vx, 0, 0.024);
    valveGroup.add(cap);

    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.014, 10), mats.brushedBrass);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(vx, 0, 0.025);
    valveGroup.add(screw);

    const slideLen = i === 0 ? 0.095 : i === 1 ? 0.125 : i === 2 ? 0.105 : 0.072;
    addULoop(
      valveGroup,
      vx,
      -0.025 - slideLen * 0.5,
      -0.006 + (i % 2) * 0.012,
      0.013,
      slideLen,
      0.007,
      Math.PI,
      i % 2 === 0 ? mats.silverPlate : mats.goldBrass,
    );

    const spatula = new THREE.Mesh(
      new THREE.BoxGeometry(i === 3 ? 0.011 : 0.015, i === 3 ? 0.052 : 0.068, 0.006),
      mats.silverPlate,
    );
    spatula.position.set(vx, i === 3 ? 0.054 : 0.062, 0.022);
    spatula.rotation.x = 0.08;
    valveGroup.add(spatula);
    spatulaMeshes.push(spatula);
  }
  inst.add(valveGroup);

  // Rich interior S-bends and tuning slide loops filling the right & lower hoop (zero empty hole!)
  addClosedLoop(inst, 0.072, 0.058, 0.006, 0.022, 0.062, 0.008, 0.42, mats.goldBrass);
  addULoop(inst, 0.056, -0.048, 0.012, 0.02, 0.066, 0.0075, -0.62, mats.brushedBrass);
  addULoop(inst, -0.082, -0.078, 0.01, 0.022, 0.055, 0.0075, 0.9, mats.goldBrass);
  addULoop(inst, -0.09, 0.066, -0.008, 0.019, 0.058, 0.007, 2.25, mats.goldBrass);

  const stay1 = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 8), mats.brushedBrass);
  stay1.position.set(0.05, 0.01, -0.004);
  stay1.rotation.z = 0.45;
  inst.add(stay1);

  // Smooth tangent leadpipe curving cleanly back toward the rear player side (-Z) instead of poking over the riser!
  const leadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.185, 0.035, 0.0),
    new THREE.Vector3(-0.205, -0.03, -0.045),
    new THREE.Vector3(-0.215, -0.065, -0.14),
    new THREE.Vector3(-0.2, -0.072, -0.22),
  ]);
  inst.add(createTaperedTube(leadCurve, 18, 10, (t) => 0.009 - t * 0.0025, mats.goldBrass));

  const mpPos = leadCurve.getPointAt(1);
  const mpTan = leadCurve.getTangentAt(1).normalize();
  const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.007, 0.038, 12), mats.silverPlate);
  mp.position.copy(mpPos).addScaledVector(mpTan, 0.016);
  mp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mpTan);
  inst.add(mp);

  // Graceful orchestral horn angle: coil & valves clearly visible, bell opens warmly out into the hall!
  inst.position.set(0, 0.72, 0);
  inst.rotation.set(-0.04, 0.18, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let flow = 0;

  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.1) : 0;
      flow += (target - flow) * (target > flow ? 0.05 : 0.028);
      const p = nowMs * 0.0017 + seed;
      const sway = Math.sin(p);
      const breath = Math.cos(p * 0.92 + 0.6);
      const idleFloat = Math.sin(nowMs * 0.0012 + seed) * 0.018;

      inst.position.y = 0.72 + idleFloat + breath * 0.024 * flow;
      inst.position.x = sway * 0.016 * flow;
      inst.rotation.x = -0.04 - flow * 0.018 + Math.cos(p * 0.78) * 0.038 * flow;
      inst.rotation.y = 0.18 + Math.sin(p * 0.5) * 0.04 * flow;
      inst.rotation.z = sway * 0.05 * flow;
      spatulaMeshes.forEach((sp, idx) => {
        const pressed = energy > 0.05 && (((midi >> idx) & 1) === 1);
        sp.position.z = pressed ? 0.015 : 0.022;
      });
    },
  };
}

export function createTrombone(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Bell section cleanly offset to the LEFT (-X = -0.115) so the animated slide NEVER clips through it!
  const bell = createFlaredBell(mats, 0.016, 0.132, 0.3, 30);
  bell.rotation.x = Math.PI / 2;
  bell.position.set(-0.115, 0.06, 0.24);
  inst.add(bell);

  const rearTube = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.72, 12), mats.goldBrass);
  rearTube.rotation.x = Math.PI / 2;
  rearTube.position.set(-0.115, 0.06, -0.1);
  inst.add(rearTube);

  const tuningBow = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.015, 10, 18, Math.PI), mats.goldBrass);
  tuningBow.rotation.y = Math.PI / 2;
  tuningBow.position.set(-0.115, 0.015, -0.45);
  inst.add(tuningBow);

  const lowerBellPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.24, 12), mats.goldBrass);
  lowerBellPipe.rotation.x = Math.PI / 2;
  lowerBellPipe.position.set(-0.115, -0.03, -0.33);
  inst.add(lowerBellPipe);

  const counterweight = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 14), mats.brushedBrass);
  counterweight.rotation.z = Math.PI / 2;
  counterweight.position.set(-0.115, 0.02, -0.47);
  inst.add(counterweight);

  // Bell tuning brace between upper and lower bell branches
  const bellBrace = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.09, 8), mats.brushedBrass);
  bellBrace.position.set(-0.115, 0.015, -0.3);
  inst.add(bellBrace);

  // Connecting cross-brace linking bell section squarely to the slide section on the RIGHT (+X = +0.065)
  const neckJoinCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.115, -0.03, -0.22),
    new THREE.Vector3(-0.04, -0.03, -0.21),
    new THREE.Vector3(0.065, -0.032, -0.16),
  ]);
  inst.add(new THREE.Mesh(new THREE.TubeGeometry(neckJoinCurve, 14, 0.013, 10, false), mats.goldBrass));

  const mainBrace = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.012, 0.012), mats.brushedBrass);
  mainBrace.position.set(-0.025, 0.032, -0.06);
  inst.add(mainBrace);

  // Inner fixed chrome slide rails (cleanly separated at x = +0.065!)
  [-0.034, 0.034].forEach((sy) => {
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.62, 10), mats.silverPlate);
    inner.rotation.x = Math.PI / 2;
    inner.position.set(0.065, sy, 0.14);
    inst.add(inner);
  });

  // Silver mouthpiece at rear of upper inner slide rail
  const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.007, 0.06, 10), mats.silverPlate);
  mp.rotation.x = Math.PI / 2;
  mp.position.set(0.065, 0.034, -0.2);
  inst.add(mp);

  // Animated outer golden U-slide smoothly extending forward (+Z) alongside the bell with ZERO clipping!
  const outerSlide = new THREE.Group();
  [-0.034, 0.034].forEach((sy) => {
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0125, 0.56, 10), mats.goldBrass);
    outer.rotation.x = Math.PI / 2;
    outer.position.set(0.065, sy, 0.2);
    outerSlide.add(outer);
  });
  const slideBrace = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.072, 8), mats.goldBrass);
  slideBrace.position.set(0.065, 0, -0.04);
  outerSlide.add(slideBrace);
  const crook = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0125, 10, 18, Math.PI), mats.goldBrass);
  crook.rotation.y = Math.PI / 2;
  crook.position.set(0.065, 0, 0.48);
  outerSlide.add(crook);
  inst.add(outerSlide);

  // Levitating STRAIGHT toward conductor (+Z), slightly pitched up
  inst.position.set(0, 0.86, 0);
  inst.rotation.set(-0.16, 0, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let slideZ = 0;
  let flow = 0;
  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.1) : 0;
      flow += (target - flow) * (target > flow ? 0.05 : 0.028);
      const p = nowMs * 0.0018 + seed;
      const sway = Math.sin(p);
      const breath = Math.cos(p * 0.9 + 0.8);
      const idleFloat = Math.sin(nowMs * 0.0013 + seed) * 0.018;

      inst.position.y = 0.86 + idleFloat + breath * 0.024 * flow;
      inst.position.x = sway * 0.016 * flow;
      inst.rotation.x = -0.16 + Math.cos(p * 0.76) * 0.035 * flow;
      inst.rotation.y = Math.sin(p * 0.5) * 0.038 * flow;
      inst.rotation.z = sway * 0.048 * flow;
      const targetZ = energy > 0.03 ? ((60 - Math.min(60, Math.max(40, midi))) / 20) * 0.34 : 0.06;
      slideZ += (targetZ - slideZ) * 0.18;
      outerSlide.position.z = slideZ;
    },
  };
}

export function createTuba(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Iconic front-piston concert tuba matching reference photo:
  // ZERO cut-open pipes — outer top branch connects smoothly straight DOWN into the inner coil/manifold!
  const outerCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.045, 0.01, 0.025), // welded solidly inside valve manifold/inner wrap!
      new THREE.Vector3(-0.01, 0.22, 0.008),  // vertical inner return branch
      new THREE.Vector3(-0.06, 0.355, 0.0),   // rounded top arch right side
      new THREE.Vector3(-0.185, 0.355, 0.0),  // rounded top arch left side
      new THREE.Vector3(-0.275, 0.215, 0.0),  // upper-left shoulder
      new THREE.Vector3(-0.285, -0.18, 0.0),  // outer left tube
      new THREE.Vector3(-0.23, -0.45, 0.0),   // bottom-left sweep
      new THREE.Vector3(-0.04, -0.515, 0.0),  // wide bottom bow base
      new THREE.Vector3(0.135, -0.415, 0.0),  // bottom-right sweep
      new THREE.Vector3(0.178, -0.15, 0.0),   // lower bell column
      new THREE.Vector3(0.182, 0.2, 0.0),     // mid bell stack
      new THREE.Vector3(0.185, 0.42, 0.0),    // bell weld collar
    ],
    false,
    'centripetal',
  );
  inst.add(
    createTaperedTube(
      outerCurve,
      64,
      22,
      (t) => 0.028 + Math.pow(t, 1.35) * 0.066,
      mats.goldBrass,
    ),
  );

  // Brass ferrule collar at the bell weld seam
  const bellCollar = new THREE.Mesh(new THREE.TorusGeometry(0.092, 0.008, 10, 28), mats.brushedBrass);
  bellCollar.rotation.x = Math.PI / 2;
  bellCollar.position.set(0.185, 0.40, 0.0);
  inst.add(bellCollar);

  // Monumental smooth flared upward-pointing bell on the RIGHT (+X)
  const bell = createFlaredBell(mats, 0.093, 0.258, 0.29, 38, 2.75);
  bell.position.set(0.185, 0.415, 0.0);
  bell.rotation.set(0.06, 0, -0.02);
  inst.add(bell);

  // Concentric closed inner oval bow nested cleanly inside the outer left bow
  const innerCurve = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.225, -0.16, 0.01),
      new THREE.Vector3(-0.22, 0.21, 0.01),
      new THREE.Vector3(-0.115, 0.305, 0.01),
      new THREE.Vector3(-0.002, 0.215, 0.01),
      new THREE.Vector3(0.025, -0.16, 0.01),
      new THREE.Vector3(-0.02, -0.375, 0.01),
      new THREE.Vector3(-0.145, -0.39, 0.01),
      new THREE.Vector3(-0.218, -0.28, 0.01),
    ],
    true,
    'centripetal',
  );
  inst.add(
    createTaperedTube(innerCurve, 44, 14, () => 0.024, mats.goldBrass),
  );

  // Third tighter closed inner tuning loop behind the valve block
  const innerLoop3 = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-0.175, -0.12, -0.01),
      new THREE.Vector3(-0.17, 0.16, -0.01),
      new THREE.Vector3(-0.09, 0.245, -0.01),
      new THREE.Vector3(-0.01, 0.165, -0.01),
      new THREE.Vector3(0.005, -0.16, -0.01),
      new THREE.Vector3(-0.04, -0.32, -0.01),
      new THREE.Vector3(-0.145, -0.315, -0.01),
    ],
    true,
    'centripetal',
  );
  inst.add(new THREE.Mesh(new THREE.TubeGeometry(innerLoop3, 36, 0.014, 12, true), mats.brushedBrass));

  // Solid front-mounted 4 vertical piston valves + pearl buttons + gleaming parallel U-slide cluster
  const pistons: THREE.Mesh[] = [];
  const valveZ = 0.072;
  for (let i = 0; i < 4; i++) {
    const vx = -0.175 + i * 0.044;
    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0155, 0.19, 14), mats.goldBrass);
    casing.position.set(vx, 0.015, valveZ);
    inst.add(casing);

    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.018, 14), mats.brushedBrass);
    topCap.position.set(vx, 0.114, valveZ);
    inst.add(topCap);

    const botCap = new THREE.Mesh(new THREE.CylinderGeometry(0.0175, 0.0175, 0.016, 14), mats.brushedBrass);
    botCap.position.set(vx, -0.084, valveZ);
    inst.add(botCap);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.026, 8), mats.silverPlate);
    stem.position.set(vx, 0.132, valveZ);
    inst.add(stem);

    const button = new THREE.Mesh(new THREE.CylinderGeometry(0.0125, 0.0115, 0.014, 12), mats.silverPlate);
    button.position.set(vx, 0.146, valveZ);
    inst.add(button);
    pistons.push(button);
  }

  // Horizontal valve manifold linking all 4 casings solidly back into the inner wrap and return branch
  const manifold = new THREE.Mesh(new THREE.BoxGeometry(0.195, 0.062, 0.085), mats.brushedBrass);
  manifold.position.set(-0.109, 0.01, 0.036);
  inst.add(manifold);

  // Gleaming vertical U-slide loop cluster directly across the front of the pistons
  addClosedLoop(inst, -0.17, -0.065, 0.102, 0.018, 0.24, 0.009, 0, mats.silverPlate);
  addClosedLoop(inst, -0.115, -0.035, 0.112, 0.021, 0.175, 0.0095, 0, mats.goldBrass);
  addClosedLoop(inst, -0.056, -0.055, 0.102, 0.019, 0.215, 0.009, 0, mats.silverPlate);
  addClosedLoop(inst, -0.005, -0.012, 0.098, 0.016, 0.145, 0.0085, 0, mats.goldBrass);

  // Leadpipe & mouthpiece curving neatly backward toward the REAR player side (-Z) — NOT protruding out the front bell side!
  const leadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.04, 0.04, 0.02),
    new THREE.Vector3(0.04, 0.13, -0.06),
    new THREE.Vector3(0.02, 0.18, -0.18),
    new THREE.Vector3(-0.04, 0.18, -0.27),
  ]);
  inst.add(createTaperedTube(leadCurve, 20, 12, (t) => 0.012 - t * 0.003, mats.goldBrass));

  const mpPos = leadCurve.getPointAt(1);
  const mpTan = leadCurve.getTangentAt(1).normalize();
  const mp = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.011, 0.052, 14), mats.silverPlate);
  mp.position.copy(mpPos).addScaledVector(mpTan, 0.022);
  mp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), mpTan);
  inst.add(mp);

  // Horizontal stays connecting bell column solidly to the left inner bows
  [-0.22, -0.04, 0.16].forEach((by) => {
    const stay = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.21, 8), mats.brushedBrass);
    stay.rotation.z = Math.PI / 2;
    stay.position.set(0.078, by, 0.015);
    inst.add(stay);
  });

  // Standing upright, facing cleanly toward conductor (+Z) with bell angled warmly forward
  inst.position.set(0, 0.9, 0);
  inst.rotation.set(-0.04, -0.16, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let flow = 0;

  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.1) : 0;
      flow += (target - flow) * (target > flow ? 0.045 : 0.025);
      const p = nowMs * 0.0015 + seed;
      const sway = Math.sin(p);
      const breath = Math.cos(p * 0.88 + 0.5);
      const idleFloat = Math.sin(nowMs * 0.0011 + seed) * 0.018;

      inst.position.y = 0.9 + idleFloat + breath * 0.026 * flow;
      inst.position.x = sway * 0.015 * flow;
      inst.rotation.x = -0.04 - flow * 0.015 + Math.cos(p * 0.72) * 0.03 * flow;
      inst.rotation.y = -0.16 + Math.sin(p * 0.48) * 0.035 * flow;
      inst.rotation.z = sway * 0.042 * flow;
      pistons.forEach((p, idx) => {
        const pressed = energy > 0.05 && (((midi >> idx) & 1) === 1);
        p.position.y = pressed ? 0.135 : 0.146;
      });
    },
  };
}

