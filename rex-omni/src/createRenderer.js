/**
 * Three.js WebGLRenderer (with preserveDrawingBuffer: true for deterministic frame capture)
 * + EffectComposer (RenderPass -> UnrealBloomPass -> REX_FILM_SHADER).
 */
import {
  Color,
  PerspectiveCamera,
  RenderPass,
  Rm as ShaderPass,
  Scene,
  Vector2,
  Vm as EffectComposer,
  WebGLRenderer,
  WebGLRenderTarget,
  Wm as UnrealBloomPass,
  Yi as HalfFloatType,
  no as SRGBColorSpace,
} from '../vendor/three-and-postprocessing.js';
import { REX_FILM_SHADER } from './shaders/screenEffects.js';

export function createRexRenderer(canvas) {
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  let width = window.innerWidth || 1280;
  let height = window.innerHeight || 720;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x08090b, 1);

  const scene = new Scene();
  scene.background = new Color('#08090b');

  const camera = new PerspectiveCamera(45, width / height, 0.05, 220);
  camera.position.set(0, 2.2, 9.2);

  const renderTarget = new WebGLRenderTarget(width * pixelRatio, height * pixelRatio, {
    type: HalfFloatType,
    samples: pixelRatio > 1.5 ? 2 : 4,
  });

  const composer = new EffectComposer(renderer, renderTarget);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));

  const bloomPass = new UnrealBloomPass(new Vector2(width, height), 0.42, 0.54, 0.7);
  composer.addPass(bloomPass);

  const filmPass = new ShaderPass(REX_FILM_SHADER);
  composer.addPass(filmPass);
  filmPass.uniforms.uRes.value.set(width * pixelRatio, height * pixelRatio);

  function resize() {
    width = window.innerWidth || 1280;
    height = window.innerHeight || 720;
    renderer.setSize(width, height, false);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    filmPass.uniforms.uRes.value.set(width * pixelRatio, height * pixelRatio);
  }

  function setPostParams({
    bloomStrength = 0.42,
    bloomThreshold = 0.7,
    ca = 0.0007,
    glitch = 0.0,
    flash = 0.0,
    grain = 0.04,
    vig = 0.34,
    time = 0,
  }) {
    bloomPass.strength = bloomStrength;
    bloomPass.threshold = bloomThreshold;
    filmPass.uniforms.uCA.value = ca;
    filmPass.uniforms.uGlitch.value = glitch;
    filmPass.uniforms.uFlash.value = flash;
    filmPass.uniforms.uGrain.value = grain;
    filmPass.uniforms.uVig.value = vig;
    filmPass.uniforms.uTime.value = time;
  }

  function render(dt) {
    composer.render(dt);
  }

  return {
    renderer,
    scene,
    camera,
    composer,
    bloomPass,
    filmPass,
    resize,
    setPostParams,
    render,
    getSize: () => ({ width, height, pixelRatio }),
  };
}
