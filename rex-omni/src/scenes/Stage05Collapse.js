/**
 * Stage 05 (S17–S20, 104–130s): SFT TRAP on 60-Car Aerial Parking Lot with bilingual `projectedAnchors`.
 */
import {
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
} from '../../vendor/three-and-postprocessing.js';
import { easeOutCubic, mulberry32, timeEnvelope, timeProgress } from '../math.js';
import { createLargeBoxWarningMaterial } from '../shaders/grpoDeGlitch.js';
import { createHologramMaterial } from '../shaders/hologramShaders.js';
import { makeBoxGeometry, makeMultiRectGeometry, makeQuadGeometry } from './geomHelpers.js';
import { makeParkingLotTexture } from './illustrations.js';

export function createStage05Collapse() {
  const group = new Group();
  const rng = mulberry32(505);

  const lotTex = makeParkingLotTexture();
  const plateMat = new MeshBasicMaterial({ map: lotTex, transparent: true, opacity: 1 });
  group.add(new Mesh(makeQuadGeometry(7.2, 4.5), plateMat));

  const railGroup = new Group();
  group.add(railGroup);
  const railMat = createHologramMaterial('#fbbf24', 0.95);
  const rTop = new Mesh(makeBoxGeometry(6.8, 0.1, 0.14), railMat);
  const rBot = new Mesh(makeBoxGeometry(6.8, 0.1, 0.14), railMat);
  rTop.position.set(0, 0.55, 0.28);
  rBot.position.set(0, -0.55, 0.28);
  const head = new Mesh(makeBoxGeometry(0.62, 1.32, 0.24), railMat);
  railGroup.add(rTop, rBot, head);

  const dupRects = [];
  for (let i = 0; i < 16; i++) {
    const ox = (rng() - 0.5) * 0.28;
    const oy = (rng() - 0.5) * 0.22;
    dupRects.push([-1.85 + ox, -0.35 + oy, -0.75 + ox, 0.45 + oy]);
  }
  const dupMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
  const dupBoxes = new LineSegments(makeMultiRectGeometry(dupRects, 0.14), dupMat);
  group.add(dupBoxes);

  const largeMat = createLargeBoxWarningMaterial();
  const largeMesh = new Mesh(makeQuadGeometry(6.95, 4.35), largeMat);
  largeMesh.position.z = 0.2;
  group.add(largeMesh);

  function update(t, elapsed) {
    const env = timeEnvelope(t, 103.6, 104.3, 129.4, 130.3);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [], glitchIntensity: 0 };

    plateMat.opacity = env;

    const glideP = timeProgress(t, 104.5, 111.0);
    const snapP = easeOutCubic(timeProgress(t, 111.4, 114.8));
    railGroup.visible = snapP < 0.99;
    head.position.set(-2.7 + glideP * 5.4, 0, 0.32);
    railGroup.position.y = -snapP * 4.5;
    railGroup.rotation.z = snapP * 0.35;
    railMat.uniforms.uOpacity.value = 0.95 * env * (1 - snapP);
    railMat.uniforms.uTime.value = elapsed;

    const dupP = timeProgress(t, 118.2, 120.8);
    dupMat.opacity = dupP * 0.96 * env;
    dupBoxes.position.set(
      Math.sin(elapsed * 32.0) * 0.06 * dupP,
      Math.cos(elapsed * 26.0) * 0.05 * dupP,
      0,
    );

    const largeP = timeProgress(t, 124.2, 126.2);
    largeMat.uniforms.uTime.value = elapsed;
    largeMat.uniforms.uOpacity.value = largeP * env;

    const glitchIntensity = (0.35 * dupP + 0.65 * largeP) * env;
    const projectedAnchors = [];
    if (snapP < 0.7) {
      projectedAnchors.push({ pos: [head.position.x, 1.18, 0.35], text: { 'zh-CN': 'Teacher Forcing 真值导轨（训练态）', en: 'Teacher-Forcing GT Rail (Training)' }, cls: 'gold', alpha: env * (1 - snapP) });
    }
    if (snapP >= 0.7 && dupP < 0.1) {
      projectedAnchors.push({ pos: [0, 1.9, 0.25], text: { 'zh-CN': '推理撤掉导轨 · 60 辆小车密集场景', en: 'Rail removed at inference · 60-car dense lot' }, cls: '', alpha: env });
    }
    if (dupP > 0.1) {
      projectedAnchors.push({ pos: [-1.3, 0.98, 0.22], text: { 'zh-CN': '连续复读重影框 ×16 · VisDrone 15.3%', en: 'Duplicate loop ×16 · VisDrone 15.3%' }, cls: 'crimson', alpha: env * dupP });
    }
    if (largeP > 0.1) {
      projectedAnchors.push({ pos: [0, -1.88, 0.26], text: { 'zh-CN': '>95% 面积吞屏巨框 · Dense200 20.5%', en: '>95%-area giant box · Dense200 20.5%' }, cls: 'crimson', alpha: env * largeP });
    }
    return { projectedAnchors, glitchIntensity };
  }

  return { group, update };
}
