import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

import { CameraTrack } from './math.js';
import { CAMERA_KEYFRAMES, IMPACT_SHAKES } from './timeline.js';
import { FILM_GRAIN_SHADER } from './shaders/screenEffects.js';

import { createAct01Collapse } from './scenes/Act01Collapse.js';
import { createAct02To06Lattice } from './scenes/Act02To06Lattice.js';
import { createAct07MultiTask } from './scenes/Act07MultiTask.js';
import { createAct08To10GrpoAndBench } from './scenes/Act08To10GrpoAndBench.js';
import { createAct07Driving } from './scenes/Act07Driving.js';
import { createAct08Finale } from './scenes/Act08Finale.js';

/**
 * Full-spec Three.js + EffectComposer cinema renderer (12 Chapters, 160s)
 * Applies cinema Dutch Tilt roll, local-axis Impact Shakes, and Whip-Pan chromatic aberration kick.
 */
export function createGETokRenderer(canvas, onProjectedAnchors) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setClearColor(0x08090b, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.16;

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x08090b, 0.019);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);
  const cameraTrack = new CameraTrack(CAMERA_KEYFRAMES, IMPACT_SHAKES);

  scene.add(new THREE.AmbientLight(0xdbeafe, 0.45));
  const rimLight = new THREE.DirectionalLight(0xff6a1a, 0.9);
  rimLight.position.set(5, 10, 6);
  scene.add(rimLight);

  const dustCount = 260;
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustPos[i * 3] = ((Math.sin(i * 12.9898) * 43758.5453) % 1 - 0.5) * 28;
    dustPos[i * 3 + 1] = ((Math.sin(i * 78.233) * 43758.5453) % 1 - 0.5) * 14;
    dustPos[i * 3 + 2] = ((Math.sin(i * 37.719) * 43758.5453) % 1 - 0.5) * 24 - 2;
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  scene.add(
    new THREE.Points(
      dustGeo,
      new THREE.PointsMaterial({ color: 0x475569, size: 0.045, transparent: true, opacity: 0.45 })
    )
  );

  const ch01 = createAct01Collapse(scene);
  const ch02To06 = createAct02To06Lattice(scene);
  const ch07 = createAct07MultiTask(scene);
  const ch08To10 = createAct08To10GrpoAndBench(scene);
  const ch11 = createAct07Driving(scene);
  const ch12 = createAct08Finale(scene);

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.42,
    0.55,
    0.72
  );
  composer.addPass(bloomPass);
  const filmPass = new ShaderPass(FILM_GRAIN_SHADER);
  composer.addPass(filmPass);

  const camPos = new THREE.Vector3();
  const camLook = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();
  const camMeta = { fov: 42, roll: 0, whipBlur: 0, shakeX: 0, shakeY: 0 };
  const projVec = new THREE.Vector3();

  let width = window.innerWidth;
  let height = window.innerHeight;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);

  function resize(w = window.innerWidth, h = window.innerHeight) {
    width = w;
    height = h;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(1, height);
    camera.updateProjectionMatrix();
    composer.setSize(width, height);
    bloomPass.resolution.set(width, height);
    filmPass.uniforms.uRes.value.set(width * pixelRatio, height * pixelRatio);
  }
  resize();

  function renderAt(t, mouseNdc = { x: 0, y: 0 }) {
    cameraTrack.sample(t, camPos, camLook, camMeta);

    // Base position + subtle parallax
    camera.position.set(camPos.x + mouseNdc.x * 0.16, camPos.y + mouseNdc.y * 0.1, camPos.z);
    camera.up.set(0, 1, 0);
    camera.lookAt(camLook);

    // Apply Dutch Tilt / Banking Roll around camera local forward axis
    if (Math.abs(camMeta.roll) > 1e-4) {
      camera.rotateZ(camMeta.roll);
    }

    // Apply deterministic local-axis Impact Shakes
    if (Math.abs(camMeta.shakeX) > 1e-4 || Math.abs(camMeta.shakeY) > 1e-4) {
      camera.matrixWorld.extractBasis(camRight, camUp, projVec);
      camera.position.addScaledVector(camRight, camMeta.shakeX);
      camera.position.addScaledVector(camUp, camMeta.shakeY);
    }

    if (Math.abs(camera.fov - camMeta.fov) > 0.01) {
      camera.fov = camMeta.fov;
      camera.updateProjectionMatrix();
    }

    const r1 = ch01.update(t);
    const r26 = ch02To06.update(t, pixelRatio);
    const r7 = ch07.update(t);
    const r810 = ch08To10.update(t);
    const r11 = ch11.update(t);
    const r12 = ch12.update(t);

    const bloomBoost = Math.max(r26.bloomBoost || 0, r7.bloomBoost || 0, r810.bloomBoost || 0, r12.bloomBoost || 0);
    bloomPass.strength = 0.42 + bloomBoost + camMeta.whipBlur * 0.14;

    filmPass.uniforms.uTime.value = t;
    filmPass.uniforms.uGlitch.value = r1.glitch || 0;
    // Whip-Pan kicks crisp directional chromatic aberration!
    filmPass.uniforms.uCA.value = 0.0008 + camMeta.whipBlur * 0.0055;
    filmPass.uniforms.uFlash.value = Math.max(r26.flash || 0, r12.flash || 0);

    composer.render();

    if (onProjectedAnchors) {
      const allAnchors = [
        ...(r26.projectedAnchors || []),
        ...(r810.projectedAnchors || []),
        ...(r11.projectedAnchors || []),
      ];
      const projected = allAnchors.map((a) => {
        projVec.copy(a.pos).project(camera);
        return {
          ...a,
          x: (projVec.x * 0.5 + 0.5) * width,
          y: (-projVec.y * 0.5 + 0.5) * height,
          visible: projVec.z < 1.0,
        };
      });
      onProjectedAnchors(projected);
    }
  }

  return { renderAt, resize, renderer, scene, camera };
}
