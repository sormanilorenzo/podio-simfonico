import * as THREE from 'three';
import type { OrchestraMaterials } from '../../Stage/materials';
import type { AnimatedInstrumentHandle } from './Strings';

export function createFlute(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Sleek horizontal silver-plated tube
  const tube = new THREE.Mesh(
    new THREE.CylinderGeometry(0.013, 0.012, 0.66, 14),
    mats.silverPlate,
  );
  tube.rotation.z = Math.PI / 2;
  inst.add(tube);

  // Headjoint crown & embouchure lip plate
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.013, 0.028, 12), mats.silverPlate);
  crown.rotation.z = Math.PI / 2;
  crown.position.set(-0.34, 0, 0);
  inst.add(crown);

  const lipPlate = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.016, 0.026), mats.chrome);
  lipPlate.position.set(-0.24, 0.011, 0);
  inst.add(lipPlate);

  // Array of silver key cups along body
  const keys: THREE.Mesh[] = [];
  for (let i = 0; i < 10; i++) {
    const key = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.006, 10), mats.chrome);
    key.position.set(-0.08 + i * 0.036, 0.014, 0.004);
    inst.add(key);
    keys.push(key);
  }

  // Levitating horizontally across the conductor's sightline, tilted slightly back
  inst.position.set(0, 0.94, 0);
  inst.rotation.set(-0.22, 0, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let flow = 0;

  return {
    group,
    update: (energy, _bowPhase, _dir, midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.15) : 0;
      flow += (target - flow) * (target > flow ? 0.055 : 0.03);
      const p = nowMs * 0.0022 + seed;
      const sway = Math.sin(p);
      const breath = Math.sin(p * 1.0 + 1.1) * 0.65 + Math.cos(p * 0.55) * 0.35;
      const idleFloat = Math.sin(nowMs * 0.0014 + seed) * 0.018;

      inst.position.y = 0.94 + idleFloat + breath * 0.032 * flow;
      inst.position.x = sway * 0.028 * flow;
      inst.rotation.x = -0.22 + Math.cos(p * 0.85) * 0.055 * flow;
      inst.rotation.y = Math.sin(p * 0.62) * 0.06 * flow;
      inst.rotation.z = sway * 0.085 * flow;
      keys.forEach((k, idx) => {
        const active = energy > 0.05 && ((midi + idx) % 3 === 0);
        k.position.y = active ? 0.0105 : 0.014;
      });
    },
  };
}

export function createOboeOrClarinet(
  mats: OrchestraMaterials,
  kind: 'oboe' | 'clarinet',
): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Authentic grenadilla-wood LatheGeometry silhouette:
  // Oboe has slender conical upper joint + graceful rounded pear-shaped bell;
  // Clarinet has wider cylindrical body + smoothly flared conical bell.
  const profile =
    kind === 'oboe'
      ? [
          new THREE.Vector2(0.011, 0.34),
          new THREE.Vector2(0.013, 0.24),
          new THREE.Vector2(0.016, 0.14),
          new THREE.Vector2(0.02, 0.0),
          new THREE.Vector2(0.025, -0.14),
          new THREE.Vector2(0.023, -0.2), // subtle bell throat waist
          new THREE.Vector2(0.042, -0.27), // rounded orchestral oboe bell bulb
          new THREE.Vector2(0.044, -0.32),
          new THREE.Vector2(0.036, -0.34),
          // Thickened rounded rim curving up into solid inner bore wall
          new THREE.Vector2(0.029, -0.342),
          new THREE.Vector2(0.026, -0.33),
          new THREE.Vector2(0.029, -0.27),
          new THREE.Vector2(0.017, -0.20),
          new THREE.Vector2(0.0, -0.20),
        ]
      : [
          new THREE.Vector2(0.017, 0.34),
          new THREE.Vector2(0.018, 0.22),
          new THREE.Vector2(0.019, 0.06),
          new THREE.Vector2(0.021, -0.12),
          new THREE.Vector2(0.032, -0.24),
          new THREE.Vector2(0.05, -0.34),
          // Thickened rounded rim curving up into solid inner flared bore wall
          new THREE.Vector2(0.044, -0.342),
          new THREE.Vector2(0.039, -0.33),
          new THREE.Vector2(0.024, -0.23),
          new THREE.Vector2(0.015, -0.16),
          new THREE.Vector2(0.0, -0.16),
        ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), mats.ebony);
  body.castShadow = true;
  inst.add(body);

  // Gleaming joint ferrule rings & bell rim ring
  const ringData: Array<[number, number]> =
    kind === 'oboe'
      ? [
          [-0.335, 0.035],
          [-0.2, 0.024],
          [-0.02, 0.021],
          [0.18, 0.015],
          [0.335, 0.012],
        ]
      : [
          [-0.335, 0.046],
          [-0.14, 0.022],
          [0.08, 0.02],
          [0.24, 0.019],
        ];
  ringData.forEach(([ry, rr]) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(rr, 0.0038, 8, 22),
      kind === 'oboe' ? mats.goldBrass : mats.silverPlate,
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0, ry, 0);
    inst.add(ring);
  });

  // Twin continuous vertical silver keywork rods flanking the body (eliminates floating box look!)
  [-0.016, 0.016].forEach((rx) => {
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.48, 8), mats.silverPlate);
    rod.position.set(rx, 0.04, 0.019);
    inst.add(rod);
  });

  // Round sculpted silver key cups mounted cleanly along the front keywork
  const keys: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const ky = 0.22 - i * 0.056;
    const key = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.006, 12), mats.silverPlate);
    key.rotation.x = Math.PI / 2;
    const kz = kind === 'oboe' ? 0.017 + (1 - ky) * 0.009 : 0.022;
    key.position.set(0, ky, kz);
    inst.add(key);
    keys.push(key);
  }

  // Oboe: cork staple seated inside upper ferrule + brass tube + triangular double reed blade!
  // Clarinet: angled black beak mouthpiece + golden ligature collar.
  if (kind === 'oboe') {
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0105, 0.032, 12), mats.riserWood);
    cork.position.set(0, 0.354, 0);
    inst.add(cork);
    const staple = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.0075, 0.045, 10), mats.goldBrass);
    staple.position.set(0, 0.388, 0);
    inst.add(staple);
    const reedBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.004), mats.ivoryKey);
    reedBlade.position.set(0, 0.42, 0);
    inst.add(reedBlade);
  } else {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.019, 0.06, 16), mats.ebony);
    barrel.position.set(0, 0.36, 0);
    inst.add(barrel);
    const ligature = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.017, 0.028, 16), mats.goldBrass);
    ligature.position.set(0, 0.4, 0);
    inst.add(ligature);
    const beak = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.015, 0.065, 12), mats.ebony);
    beak.position.set(0, 0.44, -0.005);
    beak.rotation.x = -0.14;
    inst.add(beak);
  }

  // Levitating STRAIGHT facing conductor, tilted gently backward as if held by invisible musician
  const baseY = kind === 'oboe' ? 0.88 : 0.84;
  inst.position.set(0, baseY, 0);
  inst.rotation.set(-0.28, 0, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let flow = 0;

  return {
    group,
    update: (energy, _bp, _dir, midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.15) : 0;
      flow += (target - flow) * (target > flow ? 0.055 : 0.03);
      const p = nowMs * (kind === 'oboe' ? 0.002 : 0.0019) + seed;
      const sway = Math.sin(p);
      const breath = Math.cos(p * 1.05 + 0.7) * 0.6 + Math.sin(p * 0.5) * 0.4;
      const idleFloat = Math.sin(nowMs * 0.0013 + seed) * 0.018;

      inst.position.y = baseY + idleFloat + breath * 0.028 * flow;
      inst.position.x = sway * 0.024 * flow;
      inst.rotation.x = -0.28 + Math.cos(p * 0.8) * 0.05 * flow;
      inst.rotation.y = Math.sin(p * 0.58) * 0.055 * flow;
      inst.rotation.z = sway * 0.08 * flow;
      keys.forEach((k, idx) => {
        const ky = 0.22 - idx * 0.056;
        const baseZ = kind === 'oboe' ? 0.017 + (1 - ky) * 0.009 : 0.022;
        k.position.z = energy > 0.04 && (midi + idx) % 3 === 0 ? baseZ - 0.003 : baseZ;
      });
    },
  };
}

export function createBassoon(mats: OrchestraMaterials): AnimatedInstrumentHandle {
  const group = new THREE.Group();
  const inst = new THREE.Group();

  // Tall double-tube dark maple bassoon body
  const bassJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.032, 1.18, 16), mats.celloAmber);
  bassJoint.position.set(0.022, 0.12, 0);
  bassJoint.castShadow = true;
  inst.add(bassJoint);

  const wingJoint = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.78, 16), mats.celloAmber);
  wingJoint.position.set(-0.024, -0.04, 0.01);
  inst.add(wingJoint);

  // Brass joint band binding the two parallel maple tubes solidly together
  [-0.22, 0.16, 0.34].forEach((by) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.026, 0.068), mats.brushedBrass);
    band.position.set(0, by, 0.005);
    inst.add(band);
  });

  // Iconic ivory bell collar ring at top of bass joint
  const bellRing = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.009, 10, 20), mats.ivoryKey);
  bellRing.rotation.x = Math.PI / 2;
  bellRing.position.set(0.022, 0.71, 0);
  inst.add(bellRing);

  // Solid rounded silver boot joint metal cap at base joining both tubes
  const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.048, 0.14, 18), mats.silverPlate);
  boot.position.set(0, -0.45, 0.004);
  inst.add(boot);

  // Curved S-shaped silver bocal seated SQUARELY inside the top center of the wooden wing joint!
  const bocalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.024, 0.34, 0.01),
    new THREE.Vector3(-0.024, 0.5, 0.03),
    new THREE.Vector3(-0.012, 0.56, 0.12),
    new THREE.Vector3(0.0, 0.52, 0.22),
  ]);
  const bocal = new THREE.Mesh(new THREE.TubeGeometry(bocalCurve, 22, 0.007, 10, false), mats.silverPlate);
  inst.add(bocal);

  const reed = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.018, 0.006), mats.ivoryKey);
  reed.position.set(0, 0.52, 0.23);
  inst.add(reed);

  // Connected vertical silver key rods & cups
  const keyRod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.62, 8), mats.silverPlate);
  keyRod.position.set(0.0, 0.04, 0.038);
  inst.add(keyRod);

  for (let i = 0; i < 6; i++) {
    const key = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.007, 10), mats.silverPlate);
    key.rotation.x = Math.PI / 2;
    key.position.set(0.0, -0.2 + i * 0.092, 0.04);
    inst.add(key);
  }

  // Tall bassoon levitating STRAIGHT facing conductor, tilted gently backward
  inst.position.set(0, 0.88, 0);
  inst.rotation.set(-0.22, 0, 0);
  group.add(inst);

  const seed = (group.id * 2.39996) % (Math.PI * 2);
  let flow = 0;

  return {
    group,
    update: (energy, _bp, _dir, _midi, nowMs) => {
      const target = energy > 0.04 ? Math.min(1, energy * 1.1) : 0;
      flow += (target - flow) * (target > flow ? 0.05 : 0.028);
      const p = nowMs * 0.0017 + seed;
      const sway = Math.sin(p);
      const breath = Math.cos(p * 0.95 + 0.8);
      const idleFloat = Math.sin(nowMs * 0.0012 + seed) * 0.018;

      inst.position.y = 0.88 + idleFloat + breath * 0.026 * flow;
      inst.position.x = sway * 0.02 * flow;
      inst.rotation.x = -0.22 + Math.cos(p * 0.78) * 0.04 * flow;
      inst.rotation.y = Math.sin(p * 0.52) * 0.045 * flow;
      inst.rotation.z = sway * 0.06 * flow;
    },
  };
}
