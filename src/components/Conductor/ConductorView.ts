import * as THREE from 'three';
import type { OrchestraMaterials } from '../Stage/materials';
import { CONDUCTOR_POS } from '../Orchestra/stageLayout';
import { getConductingPatternPoint } from '../../music/scoreUtils';
import type { LivePerformanceBus } from '../../types/orchestra';

/**
 * Builds the conductor's elevated mahogany podium, brass guard rail,
 * illuminated full-score stand, and first-person animated hands holding the baton.
 */
export function buildConductorSetup(mats: OrchestraMaterials): {
  podiumGroup: THREE.Group;
  handsGroup: THREE.Group;
  updateHands: (bus: LivePerformanceBus, dt: number, nowMs: number, visible: boolean) => void;
  dispose: () => void;
} {
  const podiumGroup = new THREE.Group();
  podiumGroup.position.set(CONDUCTOR_POS.x, 0, CONDUCTOR_POS.z);

  // Two-step mahogany podium platform with brass edge strips
  const baseStep = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.14, 1.56), mats.darkRosewood);
  baseStep.position.set(0, 0.07, 0);
  baseStep.receiveShadow = true;
  podiumGroup.add(baseStep);

  const topStep = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 1.24), mats.darkRosewood);
  topStep.position.set(0, 0.21, 0);
  topStep.receiveShadow = true;
  podiumGroup.add(topStep);

  // Classic dark crimson velvet carpet inlaid atop mahogany podium (not solid brass!)
  const velvetTop = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.022, 1.14), mats.velvetCrimson);
  velvetTop.position.set(0, 0.285, 0);
  velvetTop.receiveShadow = true;
  podiumGroup.add(velvetTop);

  // Perimeter brass edge moulding strips (4 thin rails leaving center velvet visible)
  const trimFront = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.026, 0.045), mats.goldBrass);
  trimFront.position.set(0, 0.28, -0.6);
  podiumGroup.add(trimFront);
  const trimBack = trimFront.clone();
  trimBack.position.set(0, 0.28, 0.6);
  podiumGroup.add(trimBack);
  const trimLeft = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.026, 1.24), mats.goldBrass);
  trimLeft.position.set(-0.7, 0.28, 0);
  podiumGroup.add(trimLeft);
  const trimRight = trimLeft.clone();
  trimRight.position.set(0.7, 0.28, 0);
  podiumGroup.add(trimRight);

  // Classic curved brass conductor guard rail behind podium
  const railGeo = new THREE.TorusGeometry(0.68, 0.02, 10, 24, Math.PI);
  const rail = new THREE.Mesh(railGeo, mats.goldBrass);
  rail.rotation.x = Math.PI / 2;
  rail.position.set(0, 1.12, 0.05);
  podiumGroup.add(rail);
  [-0.68, 0.68].forEach((px) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 10), mats.goldBrass);
    post.position.set(px, 0.7, 0.05);
    podiumGroup.add(post);
  });

  // Grand wooden conductor's score stand directly in front of conductor facing -Z
  const standGroup = new THREE.Group();
  standGroup.position.set(0, 0.28, -0.78);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.044, 0.92, 12), mats.darkRosewood);
  pedestal.position.set(0, 0.46, 0);
  standGroup.add(pedestal);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.28, 0.045, 16), mats.darkRosewood);
  foot.position.set(0, 0.022, 0);
  standGroup.add(foot);

  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0.96, 0);
  deskGroup.rotation.x = 0.64;
  standGroup.add(deskGroup);

  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.024, 0.52), mats.darkRosewood);
  deskGroup.add(desk);
  const deskTrim = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.018, 0.03), mats.goldBrass);
  deskTrim.position.set(0, 0.02, 0.25);
  deskGroup.add(deskTrim);

  // Open glowing full orchestral score on conductor's stand
  const scorePage = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.44), mats.sheetMusic);
  scorePage.rotation.x = -Math.PI / 2;
  scorePage.position.set(0, 0.018, 0);
  deskGroup.add(scorePage);

  // Brass conductor stand hood lamp
  const lampBar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.36, 10), mats.brushedBrass);
  lampBar.rotation.z = Math.PI / 2;
  lampBar.position.set(0, 0.11, -0.23);
  deskGroup.add(lampBar);
  const bulb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.01, 0.018), mats.warmLampBulb);
  bulb.position.set(0, 0.098, -0.21);
  deskGroup.add(bulb);

  podiumGroup.add(standGroup);

  // --- Virtual first-person conducting baton (NO human hands/sleeves/bodies) ---
  const handsGroup = new THREE.Group();

  const batonMount = new THREE.Group();
  batonMount.position.set(0.28, -0.22, -0.82);

  // Subtle sculpted ebony/cork handle + slim ivory virtual baton + glowing tip bead
  const batonPivot = new THREE.Group();
  batonPivot.rotation.set(0.32, -0.18, 0.38);

  const gripCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.013, 12, 12),
    mats.goldBrass,
  );
  gripCap.position.set(0, -0.01, 0);
  batonPivot.add(gripCap);

  const corkGrip = new THREE.Mesh(
    new THREE.CylinderGeometry(0.011, 0.0085, 0.075, 12),
    mats.riserWood,
  );
  corkGrip.position.set(0, 0.03, 0);
  batonPivot.add(corkGrip);

  const brassCollar = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0082, 0.01, 0.012, 12),
    mats.goldBrass,
  );
  brassCollar.position.set(0, 0.07, 0);
  batonPivot.add(brassCollar);

  const batonShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.0018, 0.0046, 0.34, 8),
    mats.ivoryKey,
  );
  batonShaft.position.set(0, 0.24, 0);
  batonPivot.add(batonShaft);

  // Luminous ivory-gold tip bead so conducting trajectory reads effortlessly against the dark hall
  const tipBead = new THREE.Mesh(
    new THREE.SphereGeometry(0.0068, 10, 10),
    new THREE.MeshBasicMaterial({ color: 0xffe8b5 }),
  );
  tipBead.position.set(0, 0.412, 0);
  batonPivot.add(tipBead);

  batonMount.add(batonPivot);
  handsGroup.add(batonMount);

  let smoothX = 0;
  let smoothY = 0;

  const updateHands = (bus: LivePerformanceBus, dt: number, nowMs: number, visible: boolean) => {
    handsGroup.visible = visible;
    if (!visible) return;

    let targetX = 0;
    let targetY = 0;
    const amp = Math.max(0.45, Math.min(1.25, bus.effectiveDynamicGain * 1.1 * bus.gestureAmplitude));

    if (bus.conductorUsingGesture) {
      targetX = bus.conductorHandX * 0.22;
      targetY = bus.conductorHandY * 0.16;
    } else if (bus.isPlaying) {
      const pt = getConductingPatternPoint(bus.beatsPerMeasure, bus.beatIndexInMeasure + bus.beatPhase);
      targetX = pt.x * 0.16 * amp;
      targetY = pt.y * 0.12 * amp;
    } else {
      // Gentle poised floating breath awaiting downbeat
      targetX = Math.sin(nowMs * 0.0012) * 0.012;
      targetY = Math.cos(nowMs * 0.0016) * 0.009 + 0.025;
    }

    const lambda = Math.min(1, dt * (bus.conductorUsingGesture ? 18 : 11));
    smoothX += (targetX - smoothX) * lambda;
    smoothY += (targetY - smoothY) * lambda;

    batonMount.position.x = 0.28 + smoothX;
    batonMount.position.y = -0.22 + smoothY;
    batonMount.rotation.z = -smoothX * 1.5;
    batonMount.rotation.x = smoothY * 1.15 + bus.accentPulse * 0.24;
  };

  return {
    podiumGroup,
    handsGroup,
    updateHands,
    dispose: () => {
      // Geometries freed when renderer disposes scene
    },
  };
}
