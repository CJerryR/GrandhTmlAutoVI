/**
 * PaperPlay Three.js Renderer Toolkit
 * Extracted from rex-omni / GETok / dualvision with critical fixes:
 *   - preserveDrawingBuffer: true (deterministic Playwright frame capture)
 *   - enableBloom toggle (disable UnrealBloomPass in ?export=1 software WebGL for speed)
 *   - Zero wall-clock dependency: uTime is strictly passed explicitly from timeline t
 *   - Built-in 3D->2D projection & screen->planeZ unprojection helpers
 *   - Full dispose() to release GPU memory on scene unmount
 */
import {
  Color,
  EffectComposer,
  HalfFloatType,
  PerspectiveCamera,
  RenderPass,
  SRGBColorSpace,
  Scene,
  ShaderPass,
  UnrealBloomPass,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from './three.js';
import { createFilmGrainShader } from './postEffects.js';

export function createRenderer(
  container,
  {
    background = '#08090b',
    fov = 45,
    near = 0.05,
    far = 220,
    enableBloom = true,
    enablePost = true,
    maxPixelRatio = 2,
  } = {}
) {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  container.appendChild(canvas);

  const pixelRatio = Math.min(window.devicePixelRatio || 1, maxPixelRatio);
  let width = container.clientWidth || window.innerWidth || 1280;
  let height = container.clientHeight || window.innerHeight || 720;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: !enablePost,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.setClearColor(new Color(background), 1);

  const scene = new Scene();
  scene.background = new Color(background);

  const camera = new PerspectiveCamera(fov, width / height, near, far);
  camera.position.set(0, 2.2, 9.2);

  let composer = null;
  let renderTarget = null;
  let bloomPass = null;
  let filmPass = null;

  if (enablePost) {
    renderTarget = new WebGLRenderTarget(
      Math.max(1, Math.round(width * pixelRatio)),
      Math.max(1, Math.round(height * pixelRatio)),
      { type: HalfFloatType }
    );
    composer = new EffectComposer(renderer, renderTarget);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    composer.addPass(new RenderPass(scene, camera));

    if (enableBloom) {
      bloomPass = new UnrealBloomPass(new Vector2(width, height), 0.38, 0.5, 0.72);
      composer.addPass(bloomPass);
    }

    filmPass = new ShaderPass(createFilmGrainShader());
    composer.addPass(filmPass);
    filmPass.uniforms.uRes.value.set(width * pixelRatio, height * pixelRatio);
  }

  function resize(nextW, nextH) {
    width = nextW || container.clientWidth || window.innerWidth || 1280;
    height = nextH || container.clientHeight || window.innerHeight || 720;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    if (composer) {
      composer.setSize(width, height);
    }
    if (filmPass) {
      filmPass.uniforms.uRes.value.set(width * pixelRatio, height * pixelRatio);
    }
  }

  function setPostParams({
    bloomStrength = 0.38,
    bloomThreshold = 0.72,
    ca = 0.0006,
    glitch = 0.0,
    flash = 0.0,
    grain = 0.035,
    vig = 0.3,
    time = 0,
  } = {}) {
    if (bloomPass) {
      bloomPass.strength = bloomStrength;
      bloomPass.threshold = bloomThreshold;
    }
    if (filmPass) {
      filmPass.uniforms.uCA.value = ca;
      filmPass.uniforms.uGlitch.value = glitch;
      filmPass.uniforms.uFlash.value = flash;
      filmPass.uniforms.uGrain.value = grain;
      filmPass.uniforms.uVig.value = vig;
      filmPass.uniforms.uTime.value = time;
    }
  }

  function render() {
    if (composer) {
      composer.render(0);
    } else {
      renderer.render(scene, camera);
    }
  }

  const _projVec = new Vector3();
  function projectToScreen(worldPos) {
    _projVec.copy(worldPos).project(camera);
    const visible = _projVec.z >= -1 && _projVec.z <= 1;
    return {
      x: (_projVec.x * 0.5 + 0.5) * width,
      y: (-_projVec.y * 0.5 + 0.5) * height,
      z: _projVec.z,
      visible,
    };
  }

  const _ndcVec = new Vector3();
  const _dirVec = new Vector3();
  function screenToPlaneZ(clientX, clientY, planeZ = 0) {
    const rect = canvas.getBoundingClientRect();
    const nx = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
    const ny = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    _ndcVec.set(nx, ny, 0.5).unproject(camera);
    _dirVec.copy(_ndcVec).sub(camera.position).normalize();
    const t = Math.abs(_dirVec.z) > 1e-6 ? (planeZ - camera.position.z) / _dirVec.z : 0;
    return new Vector3(
      camera.position.x + _dirVec.x * t,
      camera.position.y + _dirVec.y * t,
      planeZ
    );
  }

  function dispose() {
    scene.traverse((obj) => {
      if (obj.geometry && typeof obj.geometry.dispose === 'function') {
        obj.geometry.dispose();
      }
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => m && typeof m.dispose === 'function' && m.dispose());
      }
    });
    if (renderTarget) renderTarget.dispose();
    if (composer && typeof composer.dispose === 'function') composer.dispose();
    renderer.dispose();
    canvas.remove();
  }

  return {
    canvas,
    renderer,
    scene,
    camera,
    composer,
    bloomPass,
    filmPass,
    resize,
    setPostParams,
    render,
    projectToScreen,
    screenToPlaneZ,
    dispose,
    getSize: () => ({ width, height, pixelRatio }),
  };
}
