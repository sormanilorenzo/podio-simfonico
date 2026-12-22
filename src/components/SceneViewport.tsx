import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { createOrchestraMaterials } from './Stage/materials';
import { buildConcertHall } from './Stage/ConcertHall';
import { buildOrchestraEnsemble } from './Orchestra/OrchestraEnsemble';
import { buildConductorSetup } from './Conductor/ConductorView';
import { CAMERA_PRESETS } from './Orchestra/stageLayout';
import { useOrchestraStore } from '../store/orchestraStore';
import type { LivePerformanceBus, SectionFamily } from '../types/orchestra';

interface SceneViewportProps {
  bus: LivePerformanceBus;
  onPointerGesture: (x: number, y: number) => void;
  onGestureEnd: () => void;
}

// Pre-allocated scratch math helpers (zero GC in render loop)
const _targetPos = new THREE.Vector3();
const _targetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function SceneViewport({ bus, onPointerGesture, onGestureEnd }: SceneViewportProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const gestureCbRef = useRef({ onPointerGesture, onGestureEnd });
  gestureCbRef.current = { onPointerGesture, onGestureEnd };

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isSoftwareGl = detectSoftwareGl();
    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 1. Renderer setup
    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.94;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(width, height);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    container.appendChild(renderer.domElement);

    // WebGL context safety handlers
    const onContextLost = (e: Event) => {
      e.preventDefault();
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // 2. Scene, Fog & Studio Environment (RoomEnvironment on every device!)
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x130e0b);
    scene.fog = new THREE.FogExp2(0x130e0b, 0.02);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envRT = pmremGenerator.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.42;
    pmremGenerator.dispose();

    // 3. Camera
    const camera = new THREE.PerspectiveCamera(48, width / height, 0.1, 80);
    camera.position.set(
      CAMERA_PRESETS.director.pos.x,
      CAMERA_PRESETS.director.pos.y,
      CAMERA_PRESETS.director.pos.z,
    );
    scene.add(camera);

    // 4. OrbitControls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(
      CAMERA_PRESETS.director.target.x,
      CAMERA_PRESETS.director.target.y,
      CAMERA_PRESETS.director.target.z,
    );
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.maxPolarAngle = Math.PI * 0.56;
    controls.minPolarAngle = 0.18;
    controls.minDistance = 1.6;
    controls.maxDistance = 19.0;
    controls.update();

    // 5. Warm/Cool Concert-Hall 3-Point Lighting Rig (<= 1 shadow caster, anti-acne tuned)
    const hemi = new THREE.HemisphereLight(0x8ea4c9, 0x3b2312, 0.54);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffe0b2, 1.32);
    keyLight.position.set(5, 13, 10);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 1024 : 2048, isSoftwareGl ? 1024 : 2048);
    keyLight.shadow.camera.near = 1;
    keyLight.shadow.camera.far = 34;
    keyLight.shadow.camera.left = -11.5;
    keyLight.shadow.camera.right = 11.5;
    keyLight.shadow.camera.top = 11.5;
    keyLight.shadow.camera.bottom = -11.5;
    keyLight.shadow.bias = -0.0008;
    keyLight.shadow.normalBias = 0.045;
    keyLight.shadow.radius = 2.5;
    scene.add(keyLight);

    // Soft cool-neutral side fill so piano, harp, horns, and left-wing instruments read cleanly
    const sideFill = new THREE.DirectionalLight(0xa3b7db, 0.48);
    sideFill.position.set(-8, 7, 6);
    scene.add(sideFill);

    // Warm rim/backlight behind organ & brass section for silhouette separation
    const rimLight = new THREE.DirectionalLight(0xffb866, 0.68);
    rimLight.position.set(-4, 8, -10);
    scene.add(rimLight);

    // Restrained theatrical pools illuminating the golden organ pipes, strings, and brass
    const organSpot = new THREE.PointLight(0xffc966, 5.5, 22, 1.6);
    organSpot.position.set(0, 7.6, -7.8);
    scene.add(organSpot);

    const stringFill = new THREE.PointLight(0xffe1b5, 4.8, 14, 1.6);
    stringFill.position.set(-3.6, 4.6, 1.8);
    scene.add(stringFill);

    const celloFill = new THREE.PointLight(0xffe1b5, 4.8, 14, 1.6);
    celloFill.position.set(3.5, 4.6, 1.8);
    scene.add(celloFill);

    // 6. Materials, Concert Hall, Full Orchestra & Conductor Setup
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const mats = createOrchestraMaterials(maxAniso);
    const hall = buildConcertHall(mats);
    scene.add(hall.group);

    const ensemble = buildOrchestraEnsemble(mats);
    scene.add(ensemble.group);

    const conductor = buildConductorSetup(mats);
    scene.add(conductor.podiumGroup);
    camera.add(conductor.handsGroup);

    // 7. Optional Post-Processing Composer (restrained lamp-only bloom on GPU — zero white washout!)
    let composer: EffectComposer | null = null;
    if (!isSoftwareGl) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(width, height), 0.08, 0.32, 1.45));
      composer.addPass(new OutputPass());
      renderer.compile(scene, camera);
    }

    // Track camera preset transitions & cancel immediately when user drags manually
    let transitionActive = false;
    let lastCameraKey = 'director:strings';

    const onControlStart = () => {
      transitionActive = false;
    };
    controls.addEventListener('start', onControlStart);

    // Pointer-based conducting gestures when gestureMode === 'mouse'
    let pointerDown = false;
    const toNormalized = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const y = -(((e.clientY - rect.top) / rect.height) * 2 - 1);
      return { x, y };
    };
    const onPointerMove = (e: PointerEvent) => {
      if (useOrchestraStore.getState().gestureMode !== 'mouse') return;
      if (!pointerDown && e.buttons === 0) return;
      const { x, y } = toNormalized(e);
      gestureCbRef.current.onPointerGesture(x, y);
    };
    const onPointerDown = (e: PointerEvent) => {
      if (useOrchestraStore.getState().gestureMode !== 'mouse') return;
      pointerDown = true;
      controls.enabled = false;
      const { x, y } = toNormalized(e);
      gestureCbRef.current.onPointerGesture(x, y);
    };
    const onPointerUp = () => {
      pointerDown = false;
      controls.enabled = true;
      if (useOrchestraStore.getState().gestureMode === 'mouse') {
        gestureCbRef.current.onGestureEnd();
      }
    };
    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);

    // Resize observer
    const onResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      if (composer) composer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    // Render loop with proper software-WebGL pacing via afterDraw(tick)
    let disposed = false;
    let frameId = 0;
    let lastTime = performance.now();

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.ALREADY_SIGNALED;
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const nowMs = performance.now();
      const dt = Math.min(0.08, Math.max(0.001, (nowMs - lastTime) / 1000));
      lastTime = nowMs;

      const store = useOrchestraStore.getState();
      controls.enabled = store.gestureMode !== 'mouse';

      // Trigger smooth camera preset glide when user changes view mode or focus section
      const camKey = `${store.cameraMode}:${store.focusSection}`;
      if (camKey !== lastCameraKey) {
        lastCameraKey = camKey;
        transitionActive = true;
      }

      if (transitionActive) {
        const preset =
          store.cameraMode === 'instrument'
            ? CAMERA_PRESETS.instrument[store.focusSection]
            : CAMERA_PRESETS[store.cameraMode];
        _targetPos.set(preset.pos.x, preset.pos.y, preset.pos.z);
        _targetLook.set(preset.target.x, preset.target.y, preset.target.z);

        camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetPos.x, 4.8, dt);
        camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetPos.y, 4.8, dt);
        camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetPos.z, 4.8, dt);

        controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetLook.x, 4.8, dt);
        controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetLook.y, 4.8, dt);
        controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetLook.z, 4.8, dt);

        if (camera.position.distanceTo(_targetPos) < 0.03 && controls.target.distanceTo(_targetLook) < 0.03) {
          transitionActive = false;
        }
      }

      controls.update();

      // Update animated ensemble instruments & musicians
      const muted: Record<SectionFamily, boolean> = store.sectionMuted;
      ensemble.update(bus, dt, nowMs, muted);

      // Update first-person conductor hands & baton (only visible in Director View)
      conductor.updateHands(bus, dt, nowMs, store.cameraMode === 'director');

      // Subtle atmospheric stage dust drift & beam breathing
      hall.dustPoints.rotation.y += dt * 0.012;
      const beamAlpha = 0.038 + bus.effectiveDynamicGain * 0.025 + bus.downbeatPulse * 0.018;
      for (let i = 0; i < hall.beamMaterials.length; i++) {
        hall.beamMaterials[i].uniforms.uIntensity.value = beamAlpha;
      }

      if (composer) composer.render();
      else renderer.render(scene, camera);

      if (isSoftwareGl) afterDraw(tick);
      else frameId = requestAnimationFrame(tick);
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      controls.removeEventListener('start', onControlStart);
      controls.dispose();
      hall.dispose();
      ensemble.dispose();
      conductor.dispose();
      mats.dispose();
      envRT.dispose();
      if (composer) composer.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [bus]);

  return (
    <div
      ref={mountRef}
      data-testid="orchestra-canvas"
      className="fixed inset-0 w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
}
