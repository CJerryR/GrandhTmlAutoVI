/**
 * Stage 01 (S01–S04, 0–25s): THE GAP on the Optical Drafting Desk.
 * Outputs bilingual `projectedAnchors` so the mechanism is 100% clear with subtitles OFF!
 */
import {
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
} from '../../vendor/three-and-postprocessing.js';
import { easeOutCubic, timeEnvelope, timeProgress } from '../math.js';
import { createHologramMaterial } from '../shaders/hologramShaders.js';
import {
  makeBoxGeometry,
  makeMultiRectGeometry,
  makeQuadGeometry,
  makeRectWireGeometry,
} from './geomHelpers.js';
import { makeAppleTableTexture } from './illustrations.js';

export function createStage01Gap() {
  const group = new Group();

  const plateGroup = new Group();
  group.add(plateGroup);
  const appleTex = makeAppleTableTexture();
  const plateMat = new MeshBasicMaterial({ map: appleTex, transparent: true, opacity: 1 });
  plateGroup.add(new Mesh(makeQuadGeometry(7.2, 4.5), plateMat));

  const frameMat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.7 });
  plateGroup.add(new LineSegments(makeRectWireGeometry(-3.62, -2.27, 3.62, 2.27, 0.02), frameMat));

  const pxToWorld = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];
  const apples = [
    { px: 185, py: 230, red: false },
    { px: 395, py: 215, red: true },
    { px: 615, py: 235, red: false },
    { px: 825, py: 220, red: false },
    { px: 215, py: 445, red: true },
    { px: 435, py: 455, red: false },
    { px: 650, py: 435, red: true },
    { px: 845, py: 455, red: false },
  ];

  // S02: Grounding DINO boxes ALL 8 apples
  const allRects = apples.map((a) => {
    const [x, y] = pxToWorld(a.px, a.py);
    return [x - 0.42, y - 0.42, x + 0.42, y + 0.42];
  });
  const detMat = new LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  plateGroup.add(new LineSegments(makeMultiRectGeometry(allRects, 0.08), detMat));

  // S03: Standard MLLM targets 3 red apples, drifting off-target
  const redRects = apples
    .filter((a) => a.red)
    .map((a) => {
      const [x, y] = pxToWorld(a.px, a.py);
      return [x - 0.46, y - 0.46, x + 0.46, y + 0.46];
    });
  const mllmMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
  const mllmBoxes = new LineSegments(makeMultiRectGeometry(redRects, 0.1), mllmMat);
  plateGroup.add(mllmBoxes);

  // S04: 3D Cross-Entropy Loss Bar Diorama (18-25s)
  const ceGroup = new Group();
  group.add(ceGroup);
  const ceHighMat = createHologramMaterial('#ff2a4b', 0.94);
  const ceLowMat = createHologramMaterial('#fbbf24', 0.92);
  const ceHighBar = new Mesh(makeBoxGeometry(0.95, 3.5, 0.95), ceHighMat);
  const ceLowBar = new Mesh(makeBoxGeometry(0.95, 0.52, 0.95), ceLowMat);
  ceHighBar.position.set(-2.1, 0.35, 0.2);
  ceLowBar.position.set(2.1, -1.14, 0.2);
  ceGroup.add(ceHighBar, ceLowBar);

  const greenMat = new LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.9 });
  const redWireMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0.9 });
  const ambWireMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
  ceGroup.add(
    new LineSegments(makeRectWireGeometry(-2.9, -2.0, -1.3, -0.95, 0.6), greenMat),
    new LineSegments(makeRectWireGeometry(-2.83, -1.97, -1.23, -0.92, 0.65), redWireMat),
    new LineSegments(makeRectWireGeometry(1.3, -2.0, 2.0, -1.3, 0.6), greenMat),
    new LineSegments(makeRectWireGeometry(1.3, -2.0, 3.6, -0.4, 0.65), ambWireMat),
  );

  function update(t, elapsed) {
    const env = timeEnvelope(t, 0.0, 0.5, 24.4, 25.3);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [] };

    // Fade in apple desk cleanly right as Act I DOM overlay dissolves (t=4.5..5.6s)
    const plateEnv = timeEnvelope(t, 4.2, 5.4, 17.6, 18.8);
    plateGroup.visible = plateEnv > 0.01;
    plateMat.opacity = plateEnv;
    frameMat.opacity = 0.7 * plateEnv;

    const s02 = timeEnvelope(t, 6.0, 6.6, 11.4, 12.2);
    detMat.opacity = s02 * 0.95;

    const s03 = timeEnvelope(t, 12.0, 12.6, 17.6, 18.4);
    mllmMat.opacity = s03 * 0.95;
    mllmBoxes.position.set(
      Math.sin(elapsed * 7.2) * 0.26 * s03,
      Math.cos(elapsed * 5.8) * 0.18 * s03,
      0,
    );

    const s04 = timeEnvelope(t, 18.0, 18.8, 24.4, 25.2);
    ceGroup.visible = s04 > 0.01;
    const grow = easeOutCubic(timeProgress(t, 18.4, 21.0));
    ceHighBar.scale.y = Math.max(0.02, grow);
    ceHighBar.position.y = -1.4 + 1.75 * grow;
    ceLowBar.scale.y = Math.max(0.02, grow);
    ceLowBar.position.y = -1.4 + 0.26 * grow;
    ceHighMat.uniforms.uOpacity.value = 0.94 * s04;
    ceLowMat.uniforms.uOpacity.value = 0.92 * s04;
    ceHighMat.uniforms.uTime.value = elapsed;
    ceLowMat.uniforms.uTime.value = elapsed;
    greenMat.opacity = s04 * 0.9;
    redWireMat.opacity = s04 * 0.9;
    ambWireMat.opacity = s04 * 0.9;

    const projectedAnchors = [];
    if (s02 > 0.1) {
      projectedAnchors.push(
        { pos: [0, 2.52, 0.1], text: { 'zh-CN': 'Grounding DINO：框全 8 颗苹果（忽略 "red"）', en: 'Grounding DINO: boxes all 8 apples (ignores "red")' }, cls: 'cyan', alpha: s02 },
        { pos: [-2.3, 0.7, 0.12], text: { 'zh-CN': '绿苹果被误框', en: 'Green apple falsely boxed' }, cls: 'crimson', alpha: s02 },
      );
    }
    if (s03 > 0.1) {
      projectedAnchors.push(
        { pos: [0, 2.52, 0.1], text: { 'zh-CN': '常规 MLLM：听懂 "red"，但坐标漂移脱靶', en: 'Standard MLLM: understands "red", boxes drift' }, cls: 'crimson', alpha: s03 },
      );
    }
    if (s04 > 0.1) {
      projectedAnchors.push(
        { pos: [-2.1, 2.38, 0.3], text: { 'zh-CN': '<33>→<32> 仅差 1 格：CE 满额惩罚', en: '<33>→<32> (1 bin off): MAX CE loss' }, cls: 'crimson', alpha: s04 * grow },
        { pos: [2.1, -0.35, 0.3], text: { 'zh-CN': '<100>→<1000> 飞出半屏：仅错 1 个 token', en: '<100>→<1000> (huge err): 1 token err' }, cls: 'gold', alpha: s04 * grow },
      );
    }
    return { projectedAnchors };
  }

  return { group, update };
}
