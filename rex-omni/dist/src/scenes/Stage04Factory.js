/**
 * Stage 04 (S13–S16, 77–104s): 4 DATA ENGINES on Real Illustrated Plates with bilingual `projectedAnchors`.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
} from '../../vendor/three-and-postprocessing.js';
import { easeOutCubic, timeEnvelope, timeProgress } from '../math.js';
import { createHologramMaterial } from '../shaders/hologramShaders.js';
import {
  makeCircleRingGeometry,
  makeMultiRectGeometry,
  makeQuadGeometry,
  makeRectWireGeometry,
  makeSphereGeometry,
} from './geomHelpers.js';
import { makeDataEngineTexture } from './illustrations.js';

export function createStage04Factory() {
  const group = new Group();
  const pxToW = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];

  const texLemons = makeDataEngineTexture('lemons');
  const texRef = makeDataEngineTexture('referring');
  const texBanana = makeDataEngineTexture('banana');

  const plateMat = new MeshBasicMaterial({ map: texLemons, transparent: true, opacity: 1 });
  group.add(new Mesh(makeQuadGeometry(7.2, 4.5), plateMat));

  const lemonCoords = [[250, 240], [470, 230], [720, 245], [310, 420], [560, 430], [780, 410]].map(([x, y]) => pxToW(x, y));
  const lemonBoxMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
  const lemonBoxes = new LineSegments(
    makeMultiRectGeometry(lemonCoords.map(([x, y]) => [x - 0.52, y - 0.36, x + 0.52, y + 0.36]), 0.09),
    lemonBoxMat,
  );
  const razorGeo = new BufferGeometry();
  razorGeo.setAttribute('position', new BufferAttribute(new Float32Array([0, -2.3, 0.14, 0, 2.3, 0.14]), 3));
  const razorMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
  const razorLine = new LineSegments(razorGeo, razorMat);
  group.add(lemonBoxes, razorLine);

  const [p3x, p3y] = pxToW(520, 340);
  const pinMat = createHologramMaterial('#ff6a1a', 1.0);
  const pinMesh = new Mesh(makeSphereGeometry(0.14, 12, 10), pinMat);
  pinMesh.position.set(p3x, p3y + 0.15, 0.18);
  const samStencilMat = createHologramMaterial('#00e5ff', 0.45);
  const samStencil = new Mesh(makeQuadGeometry(0.85, 2.45), samStencilMat);
  samStencil.position.set(p3x, p3y - 0.1, 0.11);
  const refBoxMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0 });
  const refBox = new LineSegments(makeRectWireGeometry(p3x - 0.46, p3y - 1.38, p3x + 0.46, p3y + 1.18, 0.14), refBoxMat);
  group.add(pinMesh, samStencil, refBox);

  const [bx, by] = pxToW(500, 320);
  const naiveMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
  const naiveBox = new LineSegments(makeRectWireGeometry(bx - 1.85, by - 1.0, bx + 1.85, by + 1.0, 0.08), naiveMat);
  const xGeo = new BufferGeometry();
  xGeo.setAttribute('position', new BufferAttribute(new Float32Array([bx - 0.18, by - 0.18, 0.12, bx + 0.18, by + 0.18, 0.12, bx - 0.18, by + 0.18, 0.12, bx + 0.18, by - 0.18, 0.12]), 3));
  const naiveX = new LineSegments(xGeo, naiveMat);

  const rotGroup = new Group();
  const [rx, ry] = pxToW(475, 270);
  rotGroup.position.set(rx, ry, 0.14);
  const rotMat = new LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 });
  rotGroup.add(new LineSegments(makeRectWireGeometry(-1.95, -0.58, 1.95, 0.58, 0), rotMat));
  const diagGeo = new BufferGeometry();
  diagGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1.95, -0.58, 0.02, 1.95, 0.58, 0.02, -1.95, 0.58, 0.02, 1.95, -0.58, 0.02]), 3));
  const diagMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0 });
  rotGroup.add(new LineSegments(diagGeo, diagMat));
  const hitDotMat = createHologramMaterial('#22c55e', 1.0);
  rotGroup.add(new Mesh(makeSphereGeometry(0.12, 12, 10), hitDotMat));
  group.add(naiveBox, naiveX, rotGroup);

  const r22Mat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  const r22 = new LineSegments(makeCircleRingGeometry(2.1, 72, 0.25), r22Mat);
  group.add(r22);

  function update(t, elapsed) {
    const env = timeEnvelope(t, 76.8, 77.5, 103.4, 104.2);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [] };

    plateMat.opacity = env;
    const projectedAnchors = [];

    lemonBoxMat.opacity = 0; razorMat.opacity = 0;
    pinMesh.visible = false; samStencil.visible = false; refBoxMat.opacity = 0;
    naiveMat.opacity = 0; rotGroup.visible = false; r22Mat.opacity = 0;

    if (t < 84.0) {
      if (plateMat.map !== texLemons) { plateMat.map = texLemons; plateMat.needsUpdate = true; }
      const cutP = timeProgress(t, 79.5, 81.8);
      lemonBoxMat.opacity = 0.95 * env;
      lemonBoxMat.color.setHex(cutP > 0.5 ? 0xff6a1a : 0xff2a4b);
      razorMat.opacity = timeEnvelope(t, 79.2, 79.8, 81.5, 82.2) * env;
      razorLine.position.x = -3.6 + cutP * 7.2;
      projectedAnchors.push({
        pos: [0, 2.48, 0.16],
        text: cutP > 0.5
          ? { 'zh-CN': 'SpaCy 滤掉形容词 → 仅标 "lemon" ✓（3M 干净标签）', en: 'SpaCy strips adjective → clean "lemon" ✓ (3M)' }
          : { 'zh-CN': '原始 "green lemon" ✕ → DINO-X 误框黄柠檬', en: 'Raw "green lemon" ✕ → DINO-X mislabels yellow' },
        cls: cutP > 0.5 ? 'green' : 'crimson',
        alpha: env,
      });
    } else if (t < 91.0) {
      if (plateMat.map !== texRef) { plateMat.map = texRef; plateMat.needsUpdate = true; }
      const pPin = easeOutCubic(timeProgress(t, 84.5, 86.2));
      const pSam = easeOutCubic(timeProgress(t, 86.2, 88.2));
      const pBox = easeOutCubic(timeProgress(t, 88.0, 89.6));
      pinMesh.visible = pPin > 0.05;
      pinMat.uniforms.uOpacity.value = pPin * env;
      samStencil.visible = pSam > 0.05;
      samStencilMat.uniforms.uOpacity.value = 0.48 * pSam * env;
      samStencilMat.uniforms.uTime.value = elapsed;
      refBoxMat.opacity = pBox * env;
      projectedAnchors.push({ pos: [p3x, 2.45, 0.18], text: { 'zh-CN': 'Molmo 指点 → SAM 掩码 → 自动关联外接框（3M）', en: 'Molmo Point → SAM Mask → Box Link (3M)' }, cls: 'cyan', alpha: env });
    } else if (t < 98.0) {
      if (plateMat.map !== texBanana) { plateMat.map = texBanana; plateMat.needsUpdate = true; }
      const pNaive = easeOutCubic(timeProgress(t, 91.4, 93.2));
      const pRot = easeOutCubic(timeProgress(t, 93.6, 96.4));
      naiveMat.opacity = pNaive * (1 - 0.5 * pRot) * env;
      rotGroup.visible = pRot > 0.02;
      rotGroup.rotation.z = 0.42 * pRot;
      rotMat.opacity = pRot * env;
      diagMat.opacity = pRot * env;
      hitDotMat.uniforms.uOpacity.value = pRot * env;
      projectedAnchors.push(
        { pos: [bx, by - 0.48, 0.18], text: { 'zh-CN': '普通框中心落在物体外 ✕', en: 'Naive box center falls outside ✕' }, cls: 'crimson', alpha: pNaive * env },
        { pos: [rx, ry + 1.08, 0.18], text: { 'zh-CN': '最小旋转矩形对角交点命中内部 ✓（5M）', en: 'Min-rotated rect diagonal hits inside ✓ (5M)' }, cls: 'green', alpha: pRot * env },
      );
    } else {
      const pStack = easeOutCubic(timeProgress(t, 98.4, 102.5));
      r22Mat.opacity = pStack * env;
      r22.rotation.z = elapsed * 0.6;
      projectedAnchors.push({ pos: [0, 0, 0.3], text: { 'zh-CN': '8.9M 公开 + 13M 自产 = 22M Stage-1 SFT', en: '8.9M Public + 13M Engines = 22M SFT' }, cls: 'gold', alpha: pStack * env });
    }

    return { projectedAnchors };
  }

  return { group, update };
}
