/**
 * Stage 06 (S21–S24, 130–157s): GRPO 8-GLASS PROOF-SHEET PURGE with bilingual `projectedAnchors`.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Points,
} from '../../vendor/three-and-postprocessing.js';
import { clamp, easeInOutCubic, easeOutCubic, mulberry32, timeEnvelope, timeProgress } from '../math.js';
import { createGrpoSweepPlaneMaterial } from '../shaders/grpoDeGlitch.js';
import { createCurlShatterMaterial } from '../shaders/hologramShaders.js';
import { makeMultiRectGeometry, makeQuadGeometry, makeRectWireGeometry } from './geomHelpers.js';
import { makeParkingLotTexture } from './illustrations.js';

export function createStage06GrpoPurge() {
  const group = new Group();
  const rng = mulberry32(606);
  const pxToW = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];

  const lotTex = makeParkingLotTexture();
  const basePlateMat = new MeshBasicMaterial({ map: lotTex, transparent: true, opacity: 1 });
  const basePlate = new Mesh(makeQuadGeometry(7.2, 4.5), basePlateMat);
  basePlate.position.z = -0.05;
  group.add(basePlate);

  const cleanRects = [];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 10; col++) {
      const px = 92 + col * 88 + ((row * 7 + col * 13) % 9 - 4);
      const py = 78 + row * 94 + ((row * 11 + col * 5) % 7 - 3);
      const [x, y] = pxToW(px, py);
      cleanRects.push([x - 0.21, y - 0.13, x + 0.21, y + 0.13]);
    }
  }
  const cleanGeo = makeMultiRectGeometry(cleanRects, 0.04);

  const badRects = [[-3.35, -2.05, 3.35, 2.05]];
  for (let i = 0; i < 14; i++) {
    const ox = (rng() - 0.5) * 0.32;
    const oy = (rng() - 0.5) * 0.26;
    badRects.push([-1.8 + ox, -0.4 + oy, -0.6 + ox, 0.5 + oy]);
  }
  const badGeo = makeMultiRectGeometry(badRects, 0.04);

  const borderGeo = makeRectWireGeometry(-3.55, -2.22, 3.55, 2.22, 0);
  const goodSet = new Set([2, 4, 6]);
  const slices = [];
  for (let i = 0; i < 8; i++) {
    const isGood = goodSet.has(i);
    const sg = new Group();
    const frameMat = new LineBasicMaterial({ color: isGood ? 0x00e5ff : 0xff2a4b, transparent: true, opacity: 0.55 });
    const contentMat = new LineBasicMaterial({ color: isGood ? 0x00e5ff : 0xff2a4b, transparent: true, opacity: 0.85 });
    sg.add(new LineSegments(borderGeo, frameMat), new LineSegments(isGood ? cleanGeo : badGeo, contentMat));
    group.add(sg);
    slices.push({ index: i, isGood, isWinner: i === 4, group: sg, frameMat, contentMat });
  }

  const PCOUNT = 3200;
  const pPos = new Float32Array(PCOUNT * 3);
  const pVel = new Float32Array(PCOUNT * 3);
  const pCol = new Float32Array(PCOUNT * 3);
  const pGood = new Float32Array(PCOUNT);
  const pSize = new Float32Array(PCOUNT);
  const cBad = new Color('#ff2a4b');
  const cGood = new Color('#00e5ff');
  for (let i = 0; i < PCOUNT; i++) {
    const sIdx = i % 8;
    const isGood = goodSet.has(sIdx);
    pPos[i * 3] = (rng() - 0.5) * 6.9;
    pPos[i * 3 + 1] = (rng() - 0.5) * 4.3;
    pPos[i * 3 + 2] = (sIdx - 3.5) * 0.92;
    pVel[i * 3] = (rng() - 0.5) * 2.2;
    pVel[i * 3 + 1] = (rng() - 0.3) * 2.2;
    pVel[i * 3 + 2] = (rng() - 0.5) * 1.4;
    const c = isGood ? cGood : cBad;
    pCol[i * 3] = c.r; pCol[i * 3 + 1] = c.g; pCol[i * 3 + 2] = c.b;
    pGood[i] = isGood ? 1.0 : 0.0;
    pSize[i] = isGood ? 0.65 : 0.85 + rng() * 0.7;
  }
  const shatterGeo = new BufferGeometry();
  shatterGeo.setAttribute('position', new BufferAttribute(pPos, 3));
  shatterGeo.setAttribute('aVel', new BufferAttribute(pVel, 3));
  shatterGeo.setAttribute('aColor', new BufferAttribute(pCol, 3));
  shatterGeo.setAttribute('aGood', new BufferAttribute(pGood, 1));
  shatterGeo.setAttribute('aSize', new BufferAttribute(pSize, 1));
  const shatterMat = createCurlShatterMaterial();
  const shatterPts = new Points(shatterGeo, shatterMat);
  group.add(shatterPts);

  const sweepMat = createGrpoSweepPlaneMaterial();
  const sweepMesh = new Mesh(makeQuadGeometry(1.8, 5.4), sweepMat);
  sweepMesh.rotation.y = Math.PI * 0.5;
  group.add(sweepMesh);

  function update(t, elapsed, pixelRatio = 1) {
    const env = timeEnvelope(t, 129.6, 130.4, 156.4, 157.3);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [], flash: 0, bloomBoost: 0 };

    const splitP = easeOutCubic(timeProgress(t, 130.2, 134.5));
    const sweepP = timeProgress(t, 137.2, 144.2);
    const mergeP = easeInOutCubic(timeProgress(t, 144.8, 149.2));
    const spread = splitP * (1.0 - mergeP);
    const sweepZ = -4.0 + sweepP * 8.2;

    basePlateMat.opacity = (0.28 + 0.72 * mergeP) * env;

    slices.forEach((s) => {
      const baseZ = (s.index - 3.5) * 0.92;
      s.group.position.z = baseZ * spread + 0.06;
      const passed = clamp((sweepZ - baseZ) * 0.95, 0, 1);
      let alpha = env;
      if (!s.isGood) alpha *= 1.0 - passed;
      else if (!s.isWinner) alpha *= 1.0 - mergeP;
      s.frameMat.opacity = (s.isWinner ? 0.9 : 0.45) * alpha;
      s.contentMat.opacity = (s.isWinner ? 0.98 : 0.65) * alpha;
      s.group.visible = alpha > 0.01;
    });

    const shatterEnv = timeEnvelope(t, 136.0, 137.5, 144.5, 147.0);
    shatterPts.visible = shatterEnv > 0.01;
    shatterMat.uniforms.uSweepZ.value = sweepZ;
    shatterMat.uniforms.uOpacity.value = shatterEnv * env;
    shatterMat.uniforms.uTime.value = elapsed;
    shatterMat.uniforms.uPx.value = pixelRatio;

    const sweepVis = timeEnvelope(t, 137.0, 137.8, 143.8, 144.8);
    sweepMesh.visible = sweepVis > 0.01;
    sweepMesh.position.z = sweepZ;
    sweepMat.uniforms.uTime.value = elapsed;
    sweepMat.uniforms.uOpacity.value = sweepVis * env;

    const dFlash = Math.abs(t - 145.5);
    const flash = dFlash < 0.75 ? Math.exp(-dFlash * dFlash * 9.0) * 0.28 : 0;
    const bloomBoost = dFlash < 1.3 ? Math.exp(-dFlash * dFlash * 2.8) * 0.58 : 0;

    return {
      flash,
      bloomBoost,
      projectedAnchors: [
        { pos: [0, 2.55, 0], text: { 'zh-CN': 'GRPO G=8 采样轨 · Box IoU F1 几何打分', en: 'GRPO G=8 Rollouts · Box IoU F1 Scoring' }, cls: 'cyan', alpha: env * splitP * (1 - mergeP) },
        { pos: [0, -2.4, 0.2], text: { 'zh-CN': '低分故障轨 A_i < 0 碎裂剔除', en: 'Low-reward glitches (A_i < 0) purged' }, cls: 'crimson', alpha: env * sweepVis },
        { pos: [0, 2.55, 0.2], text: { 'zh-CN': '60 辆小车精准锁定 · Dense200: 60.2 → 78.4', en: '60 cars locked · Dense200: 60.2 → 78.4' }, cls: 'cyan', alpha: env * mergeP },
      ],
    };
  }

  return { group, update };
}
