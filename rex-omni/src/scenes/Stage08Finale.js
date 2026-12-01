/**
 * Stage 08 (S27–S28, 170–180s): OMNI GALLERY & FINALE with bilingual `projectedAnchors`.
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
import { easeOutCubic, mulberry32, timeEnvelope, timeProgress } from '../math.js';
import { createGlowPointMaterial } from '../shaders/laserGrammar.js';
import {
  makeCircleRingGeometry,
  makeQuadGeometry,
  makeRectWireGeometry,
  makeStageCardTexture,
} from './geomHelpers.js';

export function createStage08Finale() {
  const group = new Group();
  const rng = mulberry32(808);

  const galleryGroup = new Group();
  group.add(galleryGroup);
  const specs = [
    { tag: 'TABLE 2 · ZERO-SHOT', title: 'COCO Detection', metric: '72.0 F1', sub: 'Beats GDINO 69.8 & DINO 68.8', accent: '#ff6a1a' },
    { tag: 'TABLE 3 · 1,203 CLS', title: 'LVIS Long-Tail', metric: '46.9 mIoU', sub: 'SOTA mIoU · F1@0.5: 64.3', accent: '#00e5ff' },
    { tag: 'TABLE 8 · 4K UI', title: 'ScreenSpot-Pro', metric: '36.8 Acc', sub: 'Top 3B GUI · V2: 88.4%', accent: '#22c55e' },
    { tag: 'TABLE 9 · LAYOUT', title: 'DocLayNet', metric: '89.5 F1', sub: 'M6Doc: 76.3 (SEED1.5: 48.0)', accent: '#ff6a1a' },
    { tag: 'TABLE 10 · CURVED', title: 'TotalText OCR', metric: '56.6 F1', sub: 'Beats PaddleOCRv5 (40.2)', accent: '#a855f7' },
    { tag: 'TABLES 11–12', title: 'Spatial & AP10K', metric: '50% / 30.1', sub: 'Placement 50% · Pose 30.1', accent: '#00e5ff' },
  ];
  const cardGeo = makeQuadGeometry(2.75, 1.72);
  const frameGeo = makeRectWireGeometry(-1.42, -0.89, 1.42, 0.89, 0.03);
  const stages = specs.map((s, i) => {
    const mat = new MeshBasicMaterial({ map: makeStageCardTexture(s), transparent: true, opacity: 0.94, side: 2 });
    const fMat = new LineBasicMaterial({ color: s.accent, transparent: true, opacity: 0.82 });
    const sg = new Group();
    sg.add(new Mesh(cardGeo, mat), new LineSegments(frameGeo, fMat));
    const col = i % 3;
    const row = Math.floor(i / 3);
    const angle = (col - 1) * 0.44;
    const rad = 7.4;
    sg.position.set(Math.sin(angle) * rad, row === 0 ? 1.08 : -1.04, Math.cos(angle) * rad - rad);
    sg.rotation.y = -angle * 0.85;
    galleryGroup.add(sg);
    return { sg, mat, fMat, baseY: sg.position.y, idx: i };
  });

  const finaleGroup = new Group();
  group.add(finaleGroup);
  const r1Mat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.8 });
  const r2Mat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 });
  const r1 = new LineSegments(makeCircleRingGeometry(1.5, 72, 0), r1Mat);
  const r2 = new LineSegments(makeCircleRingGeometry(2.5, 84, -0.15), r2Mat);
  finaleGroup.add(r1, r2);

  const COUNT = 420;
  const pos = new Float32Array(COUNT * 3);
  const col = new Float32Array(COUNT * 3);
  const siz = new Float32Array(COUNT);
  const meta = [];
  const cO = new Color('#ff6a1a');
  const cC = new Color('#00e5ff');
  for (let i = 0; i < COUNT; i++) {
    meta.push({ angle: rng() * Math.PI * 2, rad: 1.4 + rng() * 5.6, z: (rng() - 0.5) * 3.0, speed: 0.35 + rng() * 0.5 });
    const c = i % 2 === 0 ? cO : cC;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    siz[i] = 0.75 + rng() * 1.05;
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute('position', new BufferAttribute(pos, 3));
  pGeo.setAttribute('aColor', new BufferAttribute(col, 3));
  pGeo.setAttribute('aSize', new BufferAttribute(siz, 1));
  const pMat = createGlowPointMaterial();
  finaleGroup.add(new Points(pGeo, pMat));

  function update(t, elapsed, pixelRatio = 1) {
    const pStart = timeProgress(t, 169.6, 170.5);
    group.visible = pStart > 0.005;
    if (!group.visible) return { finaleOpacity: 0, projectedAnchors: [] };

    const galEnv = timeEnvelope(t, 169.6, 170.5, 174.6, 175.6);
    galleryGroup.visible = galEnv > 0.01;
    stages.forEach((st) => {
      st.mat.opacity = 0.94 * galEnv;
      st.fMat.opacity = 0.82 * galEnv;
      st.sg.position.y = st.baseY + Math.sin(elapsed * 1.5 + st.idx) * 0.06;
    });

    const finIn = easeOutCubic(timeProgress(t, 175.0, 177.2));
    finaleGroup.visible = finIn > 0.01;
    r1.rotation.z = elapsed * 0.3;
    r2.rotation.z = -elapsed * 0.2;
    r1Mat.opacity = 0.8 * finIn;
    r2Mat.opacity = 0.58 * finIn;

    const pAttr = pGeo.getAttribute('position');
    for (let i = 0; i < COUNT; i++) {
      const m = meta[i];
      const a = m.angle + elapsed * m.speed * 0.4 + finIn * 2.0;
      const r = m.rad * (1 - 0.6 * finIn);
      pAttr.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, m.z * (1 - 0.7 * finIn));
    }
    pAttr.needsUpdate = true;
    pMat.uniforms.uOpacity.value = finIn;
    pMat.uniforms.uTime.value = elapsed;
    pMat.uniforms.uPx.value = pixelRatio;

    return {
      finaleOpacity: easeOutCubic(timeProgress(t, 176.2, 178.0)),
      projectedAnchors: galEnv > 0.1
        ? [{ pos: [0, 2.35, 0.2], text: { 'zh-CN': '单一 3B 模型零改动通吃 9+ 感知基准', en: 'One 3B model sweeps 9+ perception benchmarks' }, cls: 'cyan', alpha: galEnv }]
        : [],
    };
  }

  return { group, update };
}
