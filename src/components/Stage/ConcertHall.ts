import * as THREE from 'three';
import type { OrchestraMaterials } from './materials';

/**
 * Returns stage riser surface height (world Y) at a given (x, z) stage coordinate.
 * Stage arcs are centered at (0, 0, 2.2) facing +Z toward the conductor at (0, 0, 5.5).
 */
export const STAGE_CENTER_Z = 2.2;
export const RISER_HEIGHTS = [0, 0.34, 0.68, 1.02] as const;

export function buildConcertHall(mats: OrchestraMaterials): {
  group: THREE.Group;
  dustPoints: THREE.Points;
  beamMaterials: THREE.ShaderMaterial[];
  dispose: () => void;
} {
  const group = new THREE.Group();
  group.name = 'ConcertHall';
  const disposables: Array<{ dispose: () => void }> = [];
  const beamMaterials: THREE.ShaderMaterial[] = [];

  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    disposables.push(g);
    return g;
  };

  // --- 1. Main stage floor (flush at y = 0, top face at 0) ---
  const mainFloorGeo = trackGeo(new THREE.CylinderGeometry(13.5, 13.5, 0.4, 48, 1, false, Math.PI * 0.5, Math.PI));
  const mainFloor = new THREE.Mesh(mainFloorGeo, mats.stageFloor);
  mainFloor.position.set(0, -0.2, STAGE_CENTER_Z + 1.8);
  mainFloor.receiveShadow = true;
  group.add(mainFloor);

  // Rectangular front stage apron extending toward conductor podium
  const apronGeo = trackGeo(new THREE.BoxGeometry(27, 0.4, 8.6));
  const apron = new THREE.Mesh(apronGeo, mats.stageFloor);
  apron.position.set(0, -0.2, STAGE_CENTER_Z + 2.8);
  apron.receiveShadow = true;
  group.add(apron);

  // Decorative curved stage front edge fascia & brass nosing strip
  const edgeTrimGeo = trackGeo(new THREE.BoxGeometry(27, 0.06, 0.14));
  const edgeTrim = new THREE.Mesh(edgeTrimGeo, mats.goldBrass);
  edgeTrim.position.set(0, -0.02, STAGE_CENTER_Z + 7.12);
  group.add(edgeTrim);

  // --- 2. Three semicircular elevated risers (back arc centered at STAGE_CENTER_Z) ---
  const riserConfigs = [
    { innerR: 5.55, outerR: 12.6, height: RISER_HEIGHTS[1] },
    { innerR: 7.4, outerR: 12.6, height: RISER_HEIGHTS[2] },
    { innerR: 9.2, outerR: 12.6, height: RISER_HEIGHTS[3] },
  ];

  riserConfigs.forEach((cfg, idx) => {
    const shape = new THREE.Shape();
    const segments = 48;
    const startAngle = Math.PI * 0.06;
    const endAngle = Math.PI * 0.94;

    // Extrude in XY then rotateX(-PI/2) so shape lies on XZ extending into -Z
    for (let i = 0; i <= segments; i++) {
      const a = startAngle + (i / segments) * (endAngle - startAngle);
      const x = Math.cos(a) * cfg.outerR;
      const y = Math.sin(a) * cfg.outerR;
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    for (let i = segments; i >= 0; i--) {
      const a = startAngle + (i / segments) * (endAngle - startAngle);
      shape.lineTo(Math.cos(a) * cfg.innerR, Math.sin(a) * cfg.innerR);
    }
    shape.closePath();

    const stepH = idx === 0 ? cfg.height : cfg.height - riserConfigs[idx - 1].height;
    const geo = trackGeo(
      new THREE.ExtrudeGeometry(shape, {
        depth: stepH,
        bevelEnabled: true,
        bevelThickness: 0.015,
        bevelSize: 0.015,
        bevelSegments: 2,
      }),
    );
    geo.rotateX(-Math.PI / 2);

    const mesh = new THREE.Mesh(geo, mats.riserWood);
    mesh.position.set(0, idx === 0 ? 0 : riserConfigs[idx - 1].height, STAGE_CENTER_Z);
    mesh.receiveShadow = true;
    mesh.castShadow = false;
    group.add(mesh);

    // Subtle brass step nosing arc along each riser lip (anti-Z-fighting offset)
    const trimCurvePoints: THREE.Vector3[] = [];
    for (let i = 0; i <= 40; i++) {
      const a = startAngle + (i / 40) * (endAngle - startAngle);
      trimCurvePoints.push(
        new THREE.Vector3(Math.cos(a) * (cfg.innerR + 0.02), cfg.height + 0.01, STAGE_CENTER_Z - Math.sin(a) * (cfg.innerR + 0.02)),
      );
    }
    const trimCurve = new THREE.CatmullRomCurve3(trimCurvePoints);
    const trimGeo = trackGeo(new THREE.TubeGeometry(trimCurve, 44, 0.022, 6, false));
    const trimMesh = new THREE.Mesh(trimGeo, mats.goldBrass);
    group.add(trimMesh);

    // Warm recessed kick-light strip tucked beneath riser edge
    const kickCurve = new THREE.CatmullRomCurve3(
      trimCurvePoints.map((p) => new THREE.Vector3(p.x * 0.996, p.y - 0.035, p.z + 0.02)),
    );
    const kickGeo = trackGeo(new THREE.TubeGeometry(kickCurve, 40, 0.01, 4, false));
    const kickMat = new THREE.MeshBasicMaterial({ color: 0xc99442 });
    disposables.push(kickMat);
    group.add(new THREE.Mesh(kickGeo, kickMat));
  });

  // --- 3. Semicircular acoustic walnut rear shell wall + vertical fluted ribs ---
  const wallRadius = 13.0;
  const wallHeight = 12.0;
  const backWallGeo = trackGeo(
    new THREE.CylinderGeometry(wallRadius, wallRadius, wallHeight, 56, 1, true, Math.PI * 0.5, Math.PI),
  );
  // Show inner face
  const backWallMat = mats.walnutWall.clone();
  backWallMat.side = THREE.BackSide;
  disposables.push(backWallMat);
  const backWall = new THREE.Mesh(backWallGeo, backWallMat);
  backWall.position.set(0, wallHeight / 2 - 0.1, STAGE_CENTER_Z);
  backWall.receiveShadow = true;
  group.add(backWall);

  // Fluted vertical walnut acoustic slats (InstancedMesh for crisp rhythm & zero cost)
  const slatCount = 68;
  const slatGeo = trackGeo(new THREE.BoxGeometry(0.14, 11.4, 0.24));
  const slatMesh = new THREE.InstancedMesh(slatGeo, mats.acousticSlat, slatCount);
  const dummy = new THREE.Object3D();
  for (let i = 0; i < slatCount; i++) {
    const a = Math.PI * 0.04 + (i / (slatCount - 1)) * Math.PI * 0.92;
    const x = Math.cos(a) * (wallRadius - 0.16);
    const z = STAGE_CENTER_Z - Math.sin(a) * (wallRadius - 0.16);
    dummy.position.set(x, 5.7, z);
    dummy.rotation.set(0, a + Math.PI / 2, 0);
    dummy.scale.set(1, 1, 0.8 + ((i * 3) % 5) * 0.12);
    dummy.updateMatrix();
    slatMesh.setMatrixAt(i, dummy.matrix);
  }
  slatMesh.instanceMatrix.needsUpdate = true;
  slatMesh.computeBoundingSphere();
  group.add(slatMesh);

  // --- 4. Grand golden pipe organ façade soaring behind center stage ---
  const organGroup = new THREE.Group();
  organGroup.position.set(0, 2.2, STAGE_CENTER_Z - 11.9);

  // Organ wooden casework grounded solidly down to top riser floor (y = 1.0)
  const lowerPedestalGeo = trackGeo(new THREE.BoxGeometry(8.2, 2.4, 1.35));
  const lowerPedestal = new THREE.Mesh(lowerPedestalGeo, mats.walnutWall);
  lowerPedestal.position.set(0, -0.02, -0.12);
  organGroup.add(lowerPedestal);

  // Recessed dark rosewood acoustic choir arches inside lower organ wall
  [-2.4, 0, 2.4].forEach((ax) => {
    const panel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.75, 1.5, 0.16)), mats.darkRosewood);
    panel.position.set(ax, -0.35, 0.55);
    organGroup.add(panel);
    const archTrim = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.85, 0.08, 0.22)), mats.brushedBrass);
    archTrim.position.set(ax, 0.44, 0.56);
    organGroup.add(archTrim);
  });

  const caseBaseGeo = trackGeo(new THREE.BoxGeometry(7.9, 0.9, 1.12));
  const caseBase = new THREE.Mesh(caseBaseGeo, mats.darkRosewood);
  caseBase.position.set(0, 0.95, 0);
  organGroup.add(caseBase);

  const corniceGeo = trackGeo(new THREE.BoxGeometry(8.3, 0.24, 1.32));
  const cornice = new THREE.Mesh(corniceGeo, mats.goldBrass);
  cornice.position.set(0, 1.42, 0);
  organGroup.add(cornice);

  // Tall organ towers & graduated golden pipes
  const pipeCount = 31;
  const pipeGeo = trackGeo(new THREE.CylinderGeometry(0.085, 0.072, 1, 12));
  const pipesInst = new THREE.InstancedMesh(pipeGeo, mats.goldBrass, pipeCount);
  for (let i = 0; i < pipeCount; i++) {
    const t = (i / (pipeCount - 1)) * 2 - 1; // -1 .. 1
    // Symmetrical 3-tower cathedral organ silhouette
    const centerTower = Math.exp(-Math.pow(t * 4.5, 2)) * 2.5;
    const leftTower = Math.exp(-Math.pow((t + 0.72) * 5.2, 2)) * 1.9;
    const rightTower = Math.exp(-Math.pow((t - 0.72) * 5.2, 2)) * 1.9;
    const h = 3.2 + centerTower + leftTower + rightTower;
    const x = t * 3.5;
    const zCurve = (centerTower + leftTower + rightTower) * 0.14;
    dummy.position.set(x, 1.48 + h / 2, zCurve + 0.18);
    dummy.rotation.set(0, 0, 0);
    const radiusScale = 0.65 + (h / 5.7) * 0.65;
    dummy.scale.set(radiusScale, h, radiusScale);
    dummy.updateMatrix();
    pipesInst.setMatrixAt(i, dummy.matrix);
  }
  pipesInst.instanceMatrix.needsUpdate = true;
  pipesInst.computeBoundingSphere();
  organGroup.add(pipesInst);

  // Flanking gold arch pilaster columns framing the organ
  [-4.1, 4.1].forEach((px) => {
    const colGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.28, 9.2, 16));
    const col = new THREE.Mesh(colGeo, mats.walnutWall);
    col.position.set(px, 4.5, 0.2);
    organGroup.add(col);
    const capGeo = trackGeo(new THREE.CylinderGeometry(0.38, 0.24, 0.42, 16));
    const cap = new THREE.Mesh(capGeo, mats.goldBrass);
    cap.position.set(px, 9.2, 0.2);
    organGroup.add(cap);
  });

  group.add(organGroup);

  // --- 5. Flanking auditorium walls, brass balcony rail & crimson velvet drapes ---
  [-13.0, 13.0].forEach((sideX) => {
    const sideWallGeo = trackGeo(new THREE.BoxGeometry(0.5, 13.5, 22));
    const sideWall = new THREE.Mesh(sideWallGeo, mats.hallWallDark);
    sideWall.position.set(sideX, 6.2, STAGE_CENTER_Z + 10.5);
    group.add(sideWall);

    // Velvet acoustic wing curtain
    const drapeGeo = trackGeo(new THREE.CylinderGeometry(0.45, 0.55, 10.5, 10));
    for (let d = 0; d < 3; d++) {
      const drape = new THREE.Mesh(drapeGeo, mats.velvetCrimson);
      drape.position.set(sideX * 0.94, 5.1, STAGE_CENTER_Z + 1.2 + d * 0.95);
      drape.scale.set(0.65, 1, 1);
      group.add(drape);
    }

    // Side golden balcony fascia + glowing wall sconces
    const balcGeo = trackGeo(new THREE.BoxGeometry(1.1, 0.65, 18));
    const balc = new THREE.Mesh(balcGeo, mats.darkRosewood);
    balc.position.set(sideX - Math.sign(sideX) * 0.5, 4.8, STAGE_CENTER_Z + 10.5);
    group.add(balc);

    const railGeo = trackGeo(new THREE.BoxGeometry(0.16, 0.08, 18));
    const rail = new THREE.Mesh(railGeo, mats.goldBrass);
    rail.position.set(sideX - Math.sign(sideX) * 1.0, 5.2, STAGE_CENTER_Z + 10.5);
    group.add(rail);

    for (let s = 0; s < 4; s++) {
      const sz = STAGE_CENTER_Z + 2.5 + s * 4.2;
      const sconceBack = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.12, 0.55, 0.24)), mats.goldBrass);
      sconceBack.position.set(sideX - Math.sign(sideX) * 0.28, 3.3, sz);
      group.add(sconceBack);
      const bulb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(0.12, 10, 10)), mats.warmLampBulb);
      bulb.position.set(sideX - Math.sign(sideX) * 0.44, 3.42, sz);
      group.add(bulb);
    }
  });

  // Back auditorium enclosure (behind conductor so cinematic views never show void)
  const rearAuditoriumGeo = trackGeo(new THREE.BoxGeometry(27, 13.5, 0.6));
  const rearAuditorium = new THREE.Mesh(rearAuditoriumGeo, mats.hallWallDark);
  rearAuditorium.position.set(0, 6.2, STAGE_CENTER_Z + 21.5);
  group.add(rearAuditorium);

  // Dark tiered audience hall floor behind the conductor podium
  const hallFloorGeo = trackGeo(new THREE.BoxGeometry(27, 0.4, 15));
  const hallFloor = new THREE.Mesh(hallFloorGeo, mats.velvetCrimson);
  hallFloor.position.set(0, -1.25, STAGE_CENTER_Z + 14.5);
  group.add(hallFloor);

  // Subtle rows of crimson concert seats behind the conductor (visible in cinematic view)
  const seatGeo = trackGeo(new THREE.BoxGeometry(0.55, 0.68, 0.48));
  const seatCount = 5 * 14;
  const seatInst = new THREE.InstancedMesh(seatGeo, mats.velvetCrimson, seatCount);
  let si = 0;
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 14; col++) {
      const sx = (col - 6.5) * 0.96 + (Math.abs(col - 6.5) > 2 ? Math.sign(col - 6.5) * 0.45 : 0);
      const sz = STAGE_CENTER_Z + 8.6 + row * 1.15;
      dummy.position.set(sx, -0.68 + row * 0.14, sz);
      dummy.rotation.set(-0.08, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatInst.setMatrixAt(si++, dummy.matrix);
    }
  }
  seatInst.instanceMatrix.needsUpdate = true;
  seatInst.computeBoundingSphere();
  group.add(seatInst);

  // --- 6. Suspended acoustic canopy clouds & dark coffered ceiling ---
  const ceilingGeo = trackGeo(new THREE.PlaneGeometry(30, 38));
  const ceiling = new THREE.Mesh(ceilingGeo, mats.hallWallDark);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.set(0, 12.6, STAGE_CENTER_Z + 4);
  group.add(ceiling);

  const cloudSpecs = [
    { x: 0, y: 9.2, z: STAGE_CENTER_Z - 5.2, w: 13.5, d: 3.4, tilt: 0.18 },
    { x: 0, y: 9.8, z: STAGE_CENTER_Z - 1.2, w: 15.8, d: 3.6, tilt: 0.12 },
    { x: 0, y: 10.3, z: STAGE_CENTER_Z + 3.0, w: 17.5, d: 3.4, tilt: 0.06 },
  ];
  cloudSpecs.forEach((c) => {
    const cloudGeo = trackGeo(new THREE.BoxGeometry(c.w, 0.22, c.d));
    const cloud = new THREE.Mesh(cloudGeo, mats.canopyPlaster);
    cloud.position.set(c.x, c.y, c.z);
    cloud.rotation.x = c.tilt;
    group.add(cloud);

    const frameGeo = trackGeo(new THREE.BoxGeometry(c.w + 0.12, 0.06, 0.1));
    const frontTrim = new THREE.Mesh(frameGeo, mats.goldBrass);
    frontTrim.position.set(c.x, c.y - 0.1, c.z + c.d / 2);
    frontTrim.rotation.x = c.tilt;
    group.add(frontTrim);

    // Embedded warm theatrical stage spotlight fixtures beneath canopy
    for (let l = -2; l <= 2; l++) {
      const bulb = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.11, 0.15, 0.16, 12)), mats.warmLampBulb);
      bulb.position.set(c.x + l * (c.w * 0.2), c.y - 0.18, c.z);
      group.add(bulb);
    }
  });

  // --- 7. Subtle GLSL volumetric theatrical spotlight cones ---
  const beamShader = () =>
    new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(0xffd794) },
        uIntensity: { value: 0.048 },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          vUv = uv;
          vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
          vNormal = normalize(normalMatrix * normal);
          vViewDir = normalize(-mvPos.xyz);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        uniform float uIntensity;
        varying vec2 vUv;
        varying vec3 vNormal;
        varying vec3 vViewDir;
        void main() {
          float fresnel = pow(abs(dot(vNormal, vViewDir)), 1.6);
          float verticalFade = smoothstep(0.0, 0.25, vUv.y) * smoothstep(1.0, 0.15, vUv.y);
          float alpha = fresnel * verticalFade * uIntensity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });

  const beamTargets: Array<[number, number, number]> = [
    [-5.2, 0.5, STAGE_CENTER_Z + 1.0],
    [0.0, 0.7, STAGE_CENTER_Z - 3.0],
    [5.2, 0.5, STAGE_CENTER_Z + 1.0],
  ];
  beamTargets.forEach(([tx, ty, tz]) => {
    const mat = beamShader();
    beamMaterials.push(mat);
    disposables.push(mat);
    const coneGeo = trackGeo(new THREE.CylinderGeometry(0.45, 3.6, 10.6, 24, 1, true));
    const cone = new THREE.Mesh(coneGeo, mat);
    cone.position.set(tx, ty + 5.2, tz - 0.5);
    cone.rotation.x = 0.08;
    group.add(cone);
  });

  // --- 8. Warm drifting golden stage dust motes (soft circular bokeh sprite!) ---
  const spriteCanvas = document.createElement('canvas');
  spriteCanvas.width = 64;
  spriteCanvas.height = 64;
  const sctx = spriteCanvas.getContext('2d')!;
  const sg = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  sg.addColorStop(0, 'rgba(255,232,180,1)');
  sg.addColorStop(0.4, 'rgba(255,212,130,0.45)');
  sg.addColorStop(1, 'rgba(255,190,90,0)');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 64, 64);
  const dustTex = new THREE.CanvasTexture(spriteCanvas);
  disposables.push(dustTex);

  const dustCount = 120;
  const dustPositions = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPositions[i * 3] = (Math.random() - 0.5) * 19;
    dustPositions[i * 3 + 1] = 1.6 + Math.random() * 7.6;
    dustPositions[i * 3 + 2] = STAGE_CENTER_Z - 9 + Math.random() * 12;
  }
  const dustGeo = trackGeo(new THREE.BufferGeometry());
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
  const dustMat = new THREE.PointsMaterial({
    color: 0xffdf9e,
    map: dustTex,
    size: 0.14,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  disposables.push(dustMat);
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  return {
    group,
    dustPoints,
    beamMaterials,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
