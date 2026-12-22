import * as THREE from 'three';

export interface OrchestraMaterials {
  stageFloor: THREE.MeshPhysicalMaterial;
  riserWood: THREE.MeshStandardMaterial;
  walnutWall: THREE.MeshStandardMaterial;
  acousticSlat: THREE.MeshStandardMaterial;
  goldBrass: THREE.MeshPhysicalMaterial;
  brushedBrass: THREE.MeshPhysicalMaterial;
  silverPlate: THREE.MeshPhysicalMaterial;
  chrome: THREE.MeshPhysicalMaterial;
  copperHammered: THREE.MeshPhysicalMaterial;
  bronzeCymbal: THREE.MeshPhysicalMaterial;
  violinSpruce: THREE.MeshPhysicalMaterial;
  violaMahogany: THREE.MeshPhysicalMaterial;
  celloAmber: THREE.MeshPhysicalMaterial;
  bassChestnut: THREE.MeshPhysicalMaterial;
  pianoGlossBlack: THREE.MeshPhysicalMaterial;
  pianoSoundboard: THREE.MeshStandardMaterial;
  ivoryKey: THREE.MeshPhysicalMaterial;
  ebony: THREE.MeshStandardMaterial;
  darkRosewood: THREE.MeshPhysicalMaterial;
  calfskinHead: THREE.MeshStandardMaterial;
  velvetCrimson: THREE.MeshStandardMaterial;
  tuxedoBlack: THREE.MeshStandardMaterial;
  shirtWhite: THREE.MeshStandardMaterial;
  skinWarm: THREE.MeshStandardMaterial;
  hairDark: THREE.MeshStandardMaterial;
  musicStandMetal: THREE.MeshStandardMaterial;
  sheetMusic: THREE.MeshStandardMaterial;
  warmLampBulb: THREE.MeshStandardMaterial;
  canopyPlaster: THREE.MeshStandardMaterial;
  hallWallDark: THREE.MeshStandardMaterial;
  harpColumnGold: THREE.MeshPhysicalMaterial;
  harpString: THREE.MeshStandardMaterial;
  horsehair: THREE.MeshStandardMaterial;
  dispose: () => void;
}

function makeCanvasTexture(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  options: { srgb?: boolean; repeatX?: number; repeatY?: number; anisotropy?: number } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (options.repeatX || options.repeatY) {
    tex.repeat.set(options.repeatX ?? 1, options.repeatY ?? 1);
  }
  tex.colorSpace = options.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (options.anisotropy) {
    tex.anisotropy = options.anisotropy;
  }
  tex.needsUpdate = true;
  return tex;
}

function drawWoodPlanks(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  baseHex: string,
  grainHex: string,
  plankRows: number,
) {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, w, h);

  const rowH = h / plankRows;
  for (let r = 0; r < plankRows; r++) {
    const y0 = r * rowH;
    // Slight per-plank tonal variation
    const toneShift = ((Math.sin(r * 12.9898) * 43758.5453) % 1) * 18 - 9;
    ctx.fillStyle = toneShift > 0 ? `rgba(255,220,175,${toneShift * 0.008})` : `rgba(20,10,4,${-toneShift * 0.011})`;
    ctx.fillRect(0, y0, w, rowH);

    // Fine wood grain lines
    ctx.strokeStyle = grainHex;
    for (let g = 0; g < 16; g++) {
      ctx.globalAlpha = 0.08 + ((g * 7 + r * 3) % 5) * 0.025;
      ctx.lineWidth = 1 + ((g + r) % 2) * 0.7;
      ctx.beginPath();
      const gy = y0 + (g / 16) * rowH;
      ctx.moveTo(0, gy);
      for (let x = 0; x <= w; x += 48) {
        ctx.lineTo(x, gy + Math.sin(x * 0.014 + g + r) * 2.2);
      }
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Plank seam
    ctx.strokeStyle = 'rgba(20,10,4,0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    ctx.lineTo(w, y0);
    ctx.stroke();

    // Staggered vertical end joints
    const jointX = ((r * 173 + 90) % w);
    ctx.beginPath();
    ctx.moveTo(jointX, y0);
    ctx.lineTo(jointX, y0 + rowH);
    ctx.stroke();
  }
}

function drawSheetMusic(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#f2e8d2';
  ctx.fillRect(0, 0, w, h);

  // Subtle parchment border shading
  const grad = ctx.createRadialGradient(w / 2, h / 2, h * 0.2, w / 2, h / 2, w * 0.7);
  grad.addColorStop(0, 'rgba(255,250,235,0)');
  grad.addColorStop(1, 'rgba(130,98,55,0.22)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  // Center crease shadow for double-page open score
  ctx.fillStyle = 'rgba(60,40,20,0.2)';
  ctx.fillRect(w / 2 - 3, 0, 6, h);

  // Header title line
  ctx.fillStyle = '#2b2016';
  ctx.fillRect(w * 0.14, h * 0.06, w * 0.22, 4);
  ctx.fillRect(w * 0.64, h * 0.06, w * 0.22, 4);

  // Staves & musical notes on both pages
  [0.05, 0.54].forEach((pageX) => {
    const startX = pageX * w;
    const staffW = w * 0.41;
    for (let sys = 0; sys < 5; sys++) {
      const yTop = h * 0.14 + sys * (h * 0.165);
      ctx.strokeStyle = 'rgba(40,30,20,0.72)';
      ctx.lineWidth = 1.2;
      for (let line = 0; line < 5; line++) {
        const y = yTop + line * 5.5;
        ctx.beginPath();
        ctx.moveTo(startX, y);
        ctx.lineTo(startX + staffW, y);
        ctx.stroke();
      }
      // Measure bars
      for (let b = 0; b <= 3; b++) {
        const bx = startX + (b / 3) * staffW;
        ctx.beginPath();
        ctx.moveTo(bx, yTop);
        ctx.lineTo(bx, yTop + 22);
        ctx.stroke();
      }
      // Tiny note heads & stems
      ctx.fillStyle = '#1f160f';
      for (let n = 0; n < 12; n++) {
        const nx = startX + 12 + (n / 12) * (staffW - 22);
        const ny = yTop + (((n * 5 + sys * 3) % 9) * 2.7);
        ctx.beginPath();
        ctx.ellipse(nx, ny, 3.2, 2.3, -0.25, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(nx + 2.4, ny - 14, 1.1, 14);
      }
    }
  });
}

function drawHammeredCopper(ctx: CanvasRenderingContext2D, w: number, h: number) {
  ctx.fillStyle = '#c87742';
  ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 420; i++) {
    const x = ((i * 73) % w);
    const y = ((i * 41 + Math.floor(i / 8) * 19) % h);
    const r = 6 + (i % 6) * 2;
    const g = ctx.createRadialGradient(x, y, 1, x, y, r);
    g.addColorStop(0, i % 2 === 0 ? 'rgba(255,205,155,0.22)' : 'rgba(95,42,16,0.22)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createOrchestraMaterials(maxAnisotropy: number): OrchestraMaterials {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];

  const trackTex = (t: THREE.Texture) => {
    textures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // Stage hardwood parquet albedo + bump
  const stageWoodTex = trackTex(
    makeCanvasTexture(512, 512, (ctx, w, h) => drawWoodPlanks(ctx, w, h, '#7c4c29', '#3b1f0d', 12), {
      srgb: true,
      repeatX: 4,
      repeatY: 3,
      anisotropy: maxAnisotropy,
    }),
  );
  const stageWoodBump = trackTex(
    makeCanvasTexture(512, 512, (ctx, w, h) => drawWoodPlanks(ctx, w, h, '#808080', '#484848', 12), {
      srgb: false,
      repeatX: 4,
      repeatY: 3,
      anisotropy: maxAnisotropy,
    }),
  );

  // Darker walnut wall panels
  const walnutTex = trackTex(
    makeCanvasTexture(512, 512, (ctx, w, h) => drawWoodPlanks(ctx, w, h, '#462a19', '#201007', 8), {
      srgb: true,
      repeatX: 3,
      repeatY: 2,
      anisotropy: maxAnisotropy,
    }),
  );

  // Sheet music open score texture
  const sheetTex = trackTex(
    makeCanvasTexture(512, 384, drawSheetMusic, {
      srgb: true,
      anisotropy: maxAnisotropy,
    }),
  );
  sheetTex.wrapS = THREE.ClampToEdgeWrapping;
  sheetTex.wrapT = THREE.ClampToEdgeWrapping;

  // Hammered copper bump
  const copperTex = trackTex(
    makeCanvasTexture(256, 256, drawHammeredCopper, {
      srgb: true,
      repeatX: 2,
      repeatY: 1,
      anisotropy: maxAnisotropy,
    }),
  );

  // Concentric lathe-turned bronze cymbal grooves
  const cymbalTex = trackTex(
    makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#c6933d';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 2) {
        const lum = Math.sin(y * 0.45) * 14 + ((y * 7) % 9) - 4;
        ctx.fillStyle = lum > 0 ? `rgba(255,224,155,${lum * 0.012})` : `rgba(60,36,10,${-lum * 0.014})`;
        ctx.fillRect(0, y, w, 1.5);
      }
    }, { srgb: true, repeatX: 1, repeatY: 3, anisotropy: maxAnisotropy }),
  );

  // Subtle radial wood grain for instrument spruce/varnish
  const spruceTex = trackTex(
    makeCanvasTexture(256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#c17335';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(72,28,8,0.28)';
      for (let i = 0; i < 48; i++) {
        ctx.lineWidth = 1;
        ctx.beginPath();
        const x = (i / 48) * w;
        ctx.moveTo(x, 0);
        ctx.lineTo(x + Math.sin(i * 0.4) * 3, h);
        ctx.stroke();
      }
    }, { srgb: true, anisotropy: maxAnisotropy }),
  );

  const stageFloor = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: stageWoodTex,
      bumpMap: stageWoodBump,
      bumpScale: 0.012,
      roughness: 0.36,
      metalness: 0.04,
      clearcoat: 0.34,
      clearcoatRoughness: 0.34,
    }),
  );

  const riserWood = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9bfa4,
      map: stageWoodTex,
      bumpMap: stageWoodBump,
      bumpScale: 0.01,
      roughness: 0.44,
      metalness: 0.05,
    }),
  );

  const walnutWall = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: walnutTex,
      roughness: 0.62,
      metalness: 0.04,
    }),
  );

  const acousticSlat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5c361d,
      roughness: 0.54,
      metalness: 0.06,
    }),
  );

  const goldBrass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9a73b,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.35,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    }),
  );

  const brushedBrass = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc2923d,
      metalness: 0.88,
      roughness: 0.32,
      side: THREE.DoubleSide,
    }),
  );

  const silverPlate = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xc6cdd6,
      metalness: 0.92,
      roughness: 0.22,
      clearcoat: 0.22,
      side: THREE.DoubleSide,
    }),
  );

  const chrome = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xbac2cc,
      metalness: 0.9,
      roughness: 0.22,
      side: THREE.DoubleSide,
    }),
  );

  const copperHammered = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: copperTex,
      metalness: 0.88,
      roughness: 0.3,
      clearcoat: 0.32,
      side: THREE.DoubleSide,
    }),
  );

  const bronzeCymbal = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf2d184,
      map: cymbalTex,
      metalness: 0.92,
      roughness: 0.26,
      clearcoat: 0.28,
      side: THREE.DoubleSide,
    }),
  );

  const violinSpruce = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: spruceTex,
      roughness: 0.34,
      metalness: 0.02,
      clearcoat: 0.44,
      clearcoatRoughness: 0.28,
      side: THREE.DoubleSide,
    }),
  );

  const violaMahogany = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x9c461f,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.85,
      clearcoatRoughness: 0.15,
      side: THREE.DoubleSide,
    }),
  );

  const celloAmber = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x7e3416,
      roughness: 0.24,
      metalness: 0.04,
      clearcoat: 0.88,
      clearcoatRoughness: 0.14,
      side: THREE.DoubleSide,
    }),
  );

  const bassChestnut = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x52210e,
      roughness: 0.28,
      metalness: 0.03,
      clearcoat: 0.78,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    }),
  );

  const pianoGlossBlack = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x0f0f11,
      roughness: 0.08,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      side: THREE.DoubleSide,
    }),
  );

  const pianoSoundboard = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd4a45a,
      roughness: 0.45,
      metalness: 0.1,
      side: THREE.DoubleSide,
    }),
  );

  const ivoryKey = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xeae1d0,
      roughness: 0.28,
      metalness: 0.0,
      clearcoat: 0.32,
      side: THREE.DoubleSide,
    }),
  );

  const ebony = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x161414,
      roughness: 0.46,
      metalness: 0.08,
      side: THREE.DoubleSide,
    }),
  );

  const darkRosewood = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x3b1a12,
      roughness: 0.46,
      metalness: 0.04,
      clearcoat: 0.26,
      clearcoatRoughness: 0.38,
      side: THREE.DoubleSide,
    }),
  );

  const calfskinHead = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8cab0,
      roughness: 0.88,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  const velvetCrimson = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x5a1318,
      roughness: 0.92,
      metalness: 0.0,
    }),
  );

  const tuxedoBlack = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.85,
      metalness: 0.02,
    }),
  );

  const shirtWhite = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeee9df,
      roughness: 0.72,
      metalness: 0.0,
    }),
  );

  const skinWarm = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd6a584,
      roughness: 0.7,
      metalness: 0.0,
    }),
  );

  const hairDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x241913,
      roughness: 0.82,
      metalness: 0.05,
    }),
  );

  const musicStandMetal = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1e1d1c,
      roughness: 0.42,
      metalness: 0.72,
    }),
  );

  const sheetMusic = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd8ccb4,
      map: sheetTex,
      roughness: 0.96,
      metalness: 0.0,
      emissive: new THREE.Color(0x000000),
      emissiveIntensity: 0.0,
    }),
  );

  const warmLampBulb = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffe4aa,
      emissive: new THREE.Color(0xf0b850),
      emissiveIntensity: 1.05,
      roughness: 0.28,
    }),
  );

  const canopyPlaster = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdfd3be,
      roughness: 0.78,
      metalness: 0.02,
    }),
  );

  const hallWallDark = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1d1410,
      roughness: 0.86,
      metalness: 0.04,
    }),
  );

  const harpColumnGold = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd9a845,
      metalness: 0.94,
      roughness: 0.18,
      clearcoat: 0.6,
      side: THREE.DoubleSide,
    }),
  );

  const harpString = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf0e4c8,
      metalness: 0.35,
      roughness: 0.25,
      emissive: new THREE.Color(0xd4a853),
      emissiveIntensity: 0.06,
      side: THREE.DoubleSide,
    }),
  );

  const horsehair = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf2ebd9,
      roughness: 0.68,
      metalness: 0.0,
      side: THREE.DoubleSide,
    }),
  );

  return {
    stageFloor,
    riserWood,
    walnutWall,
    acousticSlat,
    goldBrass,
    brushedBrass,
    silverPlate,
    chrome,
    copperHammered,
    bronzeCymbal,
    violinSpruce,
    violaMahogany,
    celloAmber,
    bassChestnut,
    pianoGlossBlack,
    pianoSoundboard,
    ivoryKey,
    ebony,
    darkRosewood,
    calfskinHead,
    velvetCrimson,
    tuxedoBlack,
    shirtWhite,
    skinWarm,
    hairDark,
    musicStandMetal,
    sheetMusic,
    warmLampBulb,
    canopyPlaster,
    hallWallDark,
    harpColumnGold,
    harpString,
    horsehair,
    dispose: () => {
      textures.forEach((t) => t.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
