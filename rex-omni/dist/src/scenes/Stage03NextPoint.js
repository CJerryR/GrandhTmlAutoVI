/**
 * Stage 03 (S09–S12, 50–77s): NEXT POINT GRAMMAR on Real Illustrated Plates with bilingual `projectedAnchors`.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from '../../vendor/three-and-postprocessing.js';
import { clamp, easeOutCubic, timeEnvelope, timeProgress } from '../math.js';
import { createHologramMaterial } from '../shaders/hologramShaders.js';
import { createLaserBeamMaterial } from '../shaders/laserGrammar.js';
import {
  makeBoxGeometry,
  makeCircleRingGeometry,
  makeMultiRectGeometry,
  makeQuadGeometry,
  makeSphereGeometry,
} from './geomHelpers.js';
import { makeNextPointStageTexture } from './illustrations.js';

export function createStage03NextPoint() {
  const group = new Group();
  const pxToW = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];

  const texPoint = makeNextPointStageTexture('point');
  const texVp = makeNextPointStageTexture('vp');
  const texOcr = makeNextPointStageTexture('ocr');
  const texPose = makeNextPointStageTexture('pose');

  const plateMat = new MeshBasicMaterial({ map: texPoint, transparent: true, opacity: 1 });
  group.add(new Mesh(makeQuadGeometry(7.2, 4.5), plateMat));

  const podMat = createHologramMaterial('#ff6a1a', 0.95);
  const pod = new Mesh(makeBoxGeometry(0.4, 0.24, 0.4), podMat);
  pod.position.set(3.4, 1.8, 2.2);
  group.add(pod);

  const beamGeo = new BufferGeometry();
  beamGeo.setAttribute('position', new BufferAttribute(new Float32Array([3.4, 1.8, 2.2, 0, 0, 0.08]), 3));
  beamGeo.setAttribute('aAlong', new BufferAttribute(new Float32Array([0, 1]), 1));
  const beamMat = createLaserBeamMaterial('#ff6a1a');
  group.add(new Line(beamGeo, beamMat));

  const btnPts = [pxToW(250, 217), pxToW(520, 339), pxToW(785, 466)];
  const rings = btnPts.map(([x, y]) => {
    const m = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
    const l = new LineSegments(makeCircleRingGeometry(0.28, 32, 0.09), m);
    l.position.set(x, y, 0);
    group.add(l);
    return { line: l, mat: m, x, y };
  });

  const cupCenters = [
    pxToW(180, 250), pxToW(355, 410), pxToW(530, 250), pxToW(705, 410), pxToW(860, 250),
  ];
  const vpRefMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0 });
  const vpRefBox = new LineSegments(
    makeMultiRectGeometry([[cupCenters[0][0] - 0.45, cupCenters[0][1] - 0.42, cupCenters[0][0] + 0.45, cupCenters[0][1] + 0.42]], 0.1),
    vpRefMat,
  );
  const vpMatchMat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  const vpMatchBoxes = new LineSegments(
    makeMultiRectGeometry(
      cupCenters.slice(1).map(([x, y]) => [x - 0.45, y - 0.42, x + 0.45, y + 0.42]),
      0.1,
    ),
    vpMatchMat,
  );
  group.add(vpRefBox, vpMatchBoxes);

  const polyPts = [];
  for (let i = 0; i <= 8; i++) {
    const ang = -0.58 + (i / 8) * 1.16;
    polyPts.push(pxToW(512 + Math.sin(ang) * 355, 560 - Math.cos(ang) * 355));
  }
  for (let i = 8; i >= 0; i--) {
    const ang = -0.58 + (i / 8) * 1.16;
    polyPts.push(pxToW(512 + Math.sin(ang) * 280, 560 - Math.cos(ang) * 280));
  }
  polyPts.push(polyPts[0]);
  const polyArr = new Float32Array(polyPts.length * 3);
  polyPts.forEach((p, i) => {
    polyArr[i * 3] = p[0]; polyArr[i * 3 + 1] = p[1]; polyArr[i * 3 + 2] = 0.12;
  });
  const polyGeo = new BufferGeometry();
  polyGeo.setAttribute('position', new BufferAttribute(polyArr, 3));
  const polyMat = new LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0 });
  group.add(new Line(polyGeo, polyMat));

  const skelGroup = new Group();
  group.add(skelGroup);
  const jRaw = [
    [512, 165], [498, 156], [526, 156], [482, 165], [542, 165],
    [475, 240], [549, 240], [410, 300], [620, 290], [360, 370], [670, 240],
    [486, 370], [538, 370], [435, 470], [595, 465], [395, 560], [645, 555],
  ].map(([px, py]) => pxToW(px, py));
  const jEdges = [
    [0, 1], [0, 2], [1, 3], [2, 4], [5, 6], [5, 7], [7, 9], [6, 8], [8, 10],
    [5, 11], [6, 12], [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
  ];
  const sArr = new Float32Array(jEdges.length * 6);
  jEdges.forEach(([a, b], i) => {
    sArr[i * 6] = jRaw[a][0]; sArr[i * 6 + 1] = jRaw[a][1]; sArr[i * 6 + 2] = 0.12;
    sArr[i * 6 + 3] = jRaw[b][0]; sArr[i * 6 + 4] = jRaw[b][1]; sArr[i * 6 + 5] = 0.12;
  });
  const sGeo = new BufferGeometry();
  sGeo.setAttribute('position', new BufferAttribute(sArr, 3));
  const sMat = new LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 });
  skelGroup.add(new LineSegments(sGeo, sMat));
  const dotGeo = makeSphereGeometry(0.075, 10, 8);
  const dotMat = createHologramMaterial('#00e5ff', 0.95);
  jRaw.forEach(([x, y]) => {
    const m = new Mesh(dotGeo, dotMat);
    m.position.set(x, y, 0.14);
    skelGroup.add(m);
  });

  function update(t, elapsed) {
    const env = timeEnvelope(t, 49.6, 50.3, 76.4, 77.3);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [] };

    plateMat.opacity = env;
    podMat.uniforms.uOpacity.value = 0.92 * env;
    podMat.uniforms.uTime.value = elapsed;
    beamMat.uniforms.uTime.value = elapsed;
    beamMat.uniforms.uOpacity.value = 0.85 * env;

    const targetPt = new Vector3(0, 0, 0.1);
    const projectedAnchors = [];

    if (t < 56.0) {
      if (plateMat.map !== texPoint) { plateMat.map = texPoint; plateMat.needsUpdate = true; }
      const p = easeOutCubic(timeProgress(t, 50.4, 55.0));
      rings.forEach((r, i) => {
        const rp = clamp((p - i * 0.25) * 2.2, 0, 1);
        r.mat.opacity = rp * env;
        r.line.scale.setScalar(0.8 + 0.25 * rp + 0.08 * Math.sin(elapsed * 5 + i));
      });
      const idx = Math.min(2, Math.floor(p * 3));
      targetPt.set(rings[idx].x, rings[idx].y, 0.1);
      vpRefMat.opacity = 0; vpMatchMat.opacity = 0; polyMat.opacity = 0; skelGroup.visible = false;
      projectedAnchors.push({ pos: [rings[1].x, rings[1].y + 0.55, 0.15], text: { 'zh-CN': 'Pointing：<508><530> 直接点中按钮', en: 'Pointing: <508><530> clicks UI target' }, cls: '', alpha: p * env });
    } else if (t < 63.0) {
      if (plateMat.map !== texVp) { plateMat.map = texVp; plateMat.needsUpdate = true; }
      rings.forEach((r) => (r.mat.opacity = 0));
      const p = easeOutCubic(timeProgress(t, 56.5, 62.0));
      vpRefMat.opacity = clamp(p * 2.5, 0, 1) * env;
      vpMatchMat.opacity = clamp((p - 0.35) * 2.2, 0, 1) * env;
      const idx = Math.min(4, Math.floor(p * 5));
      targetPt.set(cupCenters[idx][0], cupCenters[idx][1], 0.1);
      polyMat.opacity = 0; skelGroup.visible = false;
      projectedAnchors.push(
        { pos: [cupCenters[0][0], cupCenters[0][1] + 0.68, 0.15], text: { 'zh-CN': '示例框编码进文本：<12><412><339><568>', en: 'Prompt box as text: <12><412><339><568>' }, cls: 'cyan', alpha: env },
        { pos: [cupCenters[2][0], cupCenters[2][1] + 0.68, 0.15], text: { 'zh-CN': '零外挂特征匹配头找出同类', en: 'Matches all cups without extra head' }, cls: '', alpha: clamp((p - 0.35) * 2.2, 0, 1) * env },
      );
    } else if (t < 70.0) {
      if (plateMat.map !== texOcr) { plateMat.map = texOcr; plateMat.needsUpdate = true; }
      rings.forEach((r) => (r.mat.opacity = 0));
      vpRefMat.opacity = 0; vpMatchMat.opacity = 0; skelGroup.visible = false;
      const p = easeOutCubic(timeProgress(t, 63.5, 68.8));
      polyMat.opacity = p * env;
      const vIdx = Math.min(polyPts.length - 1, Math.floor(p * polyPts.length));
      targetPt.set(polyPts[vIdx][0], polyPts[vIdx][1], 0.12);
      projectedAnchors.push({ pos: [0, 1.38, 0.15], text: { 'zh-CN': '弯曲 OCR 多边形 · TotalText 56.6 F1', en: 'Curved OCR Polygon · TotalText 56.6 F1' }, cls: 'purple', alpha: p * env });
    } else {
      if (plateMat.map !== texPose) { plateMat.map = texPose; plateMat.needsUpdate = true; }
      rings.forEach((r) => (r.mat.opacity = 0));
      vpRefMat.opacity = 0; vpMatchMat.opacity = 0; polyMat.opacity = 0;
      const p = easeOutCubic(timeProgress(t, 70.5, 75.8));
      skelGroup.visible = true;
      sMat.opacity = p * env;
      dotMat.uniforms.uOpacity.value = p * env;
      const jIdx = Math.min(jRaw.length - 1, Math.floor(p * jRaw.length));
      targetPt.set(jRaw[jIdx][0], jRaw[jIdx][1], 0.14);
      projectedAnchors.push({ pos: [0, 1.88, 0.16], text: { 'zh-CN': 'JSON 框 + 17 语义关节 · AP10K 30.1', en: 'JSON Box + 17 Joints · AP10K 30.1' }, cls: 'green', alpha: p * env });
    }

    const posAttr = beamGeo.getAttribute('position');
    posAttr.setXYZ(1, targetPt.x, targetPt.y, targetPt.z);
    posAttr.needsUpdate = true;

    return { projectedAnchors };
  }

  return { group, update };
}
