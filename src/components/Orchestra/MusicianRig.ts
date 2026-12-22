import * as THREE from 'three';
import type { OrchestraMaterials } from '../Stage/materials';

/** Creates an elegant wood-and-velvet concert orchestra chair grounded at y = 0. */
export function createConcertChair(mats: OrchestraMaterials): THREE.Group {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.045, 0.42), mats.velvetCrimson);
  seat.position.set(0, 0.45, 0);
  seat.castShadow = true;
  seat.receiveShadow = true;
  g.add(seat);

  const legGeo = new THREE.CylinderGeometry(0.016, 0.013, 0.45, 8);
  [
    [-0.17, -0.17],
    [0.17, -0.17],
    [-0.17, 0.17],
    [0.17, 0.17],
  ].forEach(([lx, lz]) => {
    const leg = new THREE.Mesh(legGeo, mats.ebony);
    leg.position.set(lx, 0.225, lz);
    g.add(leg);
  });

  // Backrest posts + curved padded rail
  [-0.17, 0.17].forEach((bx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.42, 8), mats.ebony);
    post.position.set(bx, 0.66, -0.18);
    g.add(post);
  });
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.16, 0.03), mats.velvetCrimson);
  back.position.set(0, 0.8, -0.18);
  g.add(back);

  return g;
}

/** Creates a classic orchestra music stand with illuminated sheet music & warm brass hood lamp. */
export function createMusicStand(mats: OrchestraMaterials, scale = 1): THREE.Group {
  const g = new THREE.Group();

  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.03, 16), mats.musicStandMetal);
  base.position.set(0, 0.015, 0);
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.018, 0.94, 8), mats.musicStandMetal);
  shaft.position.set(0, 0.48, 0);
  g.add(shaft);

  const deskGroup = new THREE.Group();
  deskGroup.position.set(0, 0.98, 0);
  deskGroup.rotation.x = -0.52;
  g.add(deskGroup);

  const desk = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.34, 0.016), mats.musicStandMetal);
  deskGroup.add(desk);

  const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.016, 0.045), mats.musicStandMetal);
  ledge.position.set(0, -0.168, 0.025);
  deskGroup.add(ledge);

  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.43, 0.3), mats.sheetMusic);
  sheet.position.set(0, 0, 0.011);
  deskGroup.add(sheet);

  // Classic warm brass orchestra stand lamp hood at top of desk
  const hood = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.28, 10), mats.brushedBrass);
  hood.rotation.z = Math.PI / 2;
  hood.position.set(0, 0.195, 0.055);
  deskGroup.add(hood);

  const bulbStrip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.01, 0.016), mats.warmLampBulb);
  bulbStrip.position.set(0, 0.18, 0.05);
  deskGroup.add(bulbStrip);

  g.scale.setScalar(scale);
  return g;
}
