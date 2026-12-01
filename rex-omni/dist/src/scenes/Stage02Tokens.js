/**
 * Stage 02 (S05–S08, 25–50s): 1000 COORD TOKENS with bilingual 3D->2D `projectedAnchors`.
 */
import {
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
} from '../../vendor/three-and-postprocessing.js';
import { easeInOutCubic, easeOutCubic, mulberry32, timeEnvelope, timeProgress } from '../math.js';
import { createHologramMaterial } from '../shaders/hologramShaders.js';
import { createTargetPlaneMaterial } from '../shaders/lexiconBridge.js';
import { makeBoxGeometry, makeCircleRingGeometry, makeQuadGeometry } from './geomHelpers.js';

export function createStage02Tokens() {
  const group = new Group();
  const rng = mulberry32(202);

  const s05Group = new Group();
  group.add(s05Group);
  const slabGeo = makeBoxGeometry(0.24, 0.72, 0.08);
  const dimMat = createHologramMaterial('#475569', 0.45);
  const hotMat = createHologramMaterial('#ff6a1a', 0.96);
  const slabs = [];
  for (let i = 0; i < 32; i++) {
    const isCoord = i >= 20;
    const m = new Mesh(slabGeo, isCoord ? hotMat : dimMat);
    const angle = ((i / 31) - 0.5) * 2.1;
    const rad = 5.4;
    m.position.set(Math.sin(angle) * rad, 0.25, Math.cos(angle) * rad - rad + 0.8);
    m.rotation.y = -angle;
    s05Group.add(m);
    slabs.push({ mesh: m, isCoord, idx: i });
  }

  const s06Group = new Group();
  group.add(s06Group);
  const atomGeo = makeBoxGeometry(0.32, 0.32, 0.32);
  const atomMat = createHologramMaterial('#ff2a4b', 0.88);
  const atoms = [];
  for (let i = 0; i < 15; i++) {
    const m = new Mesh(atomGeo, atomMat);
    const sx = (i - 7) * 0.48;
    const sy = Math.sin(i * 1.1) * 0.55 + 0.45;
    const sz = (rng() - 0.5) * 0.7;
    m.position.set(sx, sy, sz);
    s06Group.add(m);
    atoms.push({ mesh: m, sx, sy, sz });
  }
  const chipGeo = makeBoxGeometry(0.82, 0.46, 0.18);
  const chipMat = createHologramMaterial('#ff6a1a', 0.96);
  const chips = [];
  for (let i = 0; i < 4; i++) {
    const m = new Mesh(chipGeo, chipMat);
    m.position.set((i - 1.5) * 1.08, 0.2, 0.2);
    s06Group.add(m);
    chips.push(m);
  }
  const magMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.7 });
  const magRing = new LineSegments(makeCircleRingGeometry(2.3, 64, 0), magMat);
  s06Group.add(magRing);

  const s07Group = new Group();
  group.add(s07Group);
  const seedMat = createHologramMaterial('#ff2a4b', 0.88);
  const rexMat = createHologramMaterial('#00e5ff', 0.96);
  const seedBar = new Mesh(makeBoxGeometry(6.0, 0.42, 0.3), seedMat);
  const rexBar = new Mesh(makeBoxGeometry(0.36, 0.42, 0.3), rexMat);
  seedBar.position.set(0, 0.85, 0.4);
  rexBar.position.set(-2.82, -0.35, 0.4);
  s07Group.add(seedBar, rexBar);

  const planeMat = createTargetPlaneMaterial();
  const planeMesh = new Mesh(makeQuadGeometry(7.2, 4.5), planeMat);
  planeMesh.rotation.x = -0.32;
  group.add(planeMesh);

  function update(t, elapsed) {
    const env = timeEnvelope(t, 24.8, 25.4, 49.4, 50.2);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [] };

    const e05 = timeEnvelope(t, 25.0, 25.7, 30.4, 31.3);
    s05Group.visible = e05 > 0.01;
    dimMat.uniforms.uOpacity.value = 0.45 * e05;
    hotMat.uniforms.uOpacity.value = 0.96 * e05;
    dimMat.uniforms.uTime.value = elapsed;
    hotMat.uniforms.uTime.value = elapsed;
    slabs.forEach((s) => {
      if (s.isCoord) s.mesh.position.y = 0.45 + Math.sin(elapsed * 4 + s.idx * 0.4) * 0.14;
    });

    const e06 = timeEnvelope(t, 30.9, 31.6, 37.4, 38.3);
    s06Group.visible = e06 > 0.01;
    const compP = easeInOutCubic(timeProgress(t, 32.0, 35.2));
    atoms.forEach((a, idx) => {
      const tx = ((idx % 4) - 1.5) * 1.08;
      a.mesh.position.set(
        a.sx * (1 - compP) + tx * compP,
        a.sy * (1 - compP) + 0.2 * compP,
        a.sz * (1 - compP) + 0.2 * compP,
      );
      a.mesh.rotation.x = elapsed * 1.6 + idx;
      a.mesh.scale.setScalar(Math.max(0.01, 1 - compP));
    });
    atomMat.uniforms.uOpacity.value = 0.88 * e06 * (1 - compP);
    chipMat.uniforms.uOpacity.value = 0.96 * e06 * compP;
    chipMat.uniforms.uTime.value = elapsed;
    chips.forEach((c) => c.scale.setScalar(Math.max(0.01, compP)));
    magRing.rotation.z = elapsed * 1.4;
    magMat.opacity = 0.75 * e06 * (1 - Math.abs(compP - 0.5) * 1.6);

    const e07 = timeEnvelope(t, 37.9, 38.6, 43.4, 44.3);
    s07Group.visible = e07 > 0.01;
    const raceP = easeOutCubic(timeProgress(t, 38.5, 42.0));
    seedBar.scale.x = Math.max(0.02, raceP);
    seedBar.position.x = -3.0 + 3.0 * raceP;
    rexBar.scale.x = Math.max(0.02, Math.min(1, raceP * 4.0));
    seedMat.uniforms.uOpacity.value = 0.88 * e07;
    rexMat.uniforms.uOpacity.value = 0.96 * e07;

    const e08 = timeEnvelope(t, 43.8, 44.6, 49.4, 50.2);
    planeMesh.visible = e08 > 0.01;
    planeMat.uniforms.uOpacity.value = 0.92 * e08;
    planeMat.uniforms.uTime.value = elapsed;
    planeMat.uniforms.uScanY.value = elapsed * 0.35;

    const projectedAnchors = [];
    if (e05 > 0.1) {
      projectedAnchors.push(
        { pos: [1.8, 1.38, 0.8], text: { 'zh-CN': '词表末尾 1,000 位 → <0>–<999>（零新增参数）', en: 'Last 1,000 vocab slots → <0>–<999> (+0 params)' }, cls: '', alpha: e05 },
      );
    }
    if (e06 > 0.1) {
      projectedAnchors.push({
        pos: [0, 1.38, 0.3],
        text: compP < 0.5
          ? { 'zh-CN': '旧格式：15 个原子数字 + 分隔符 token', en: 'Old format: 15 atomic digit + separator tokens' }
          : { 'zh-CN': 'Rex-Omni：4 个专用坐标 token <x0><y0><x1><y1>', en: 'Rex-Omni: 4 special coord tokens <x0><y0><x1><y1>' },
        cls: compP < 0.5 ? 'crimson' : 'cyan',
        alpha: e06,
      });
    }
    if (e07 > 0.1) {
      projectedAnchors.push(
        { pos: [1.5, 1.38, 0.5], text: { 'zh-CN': 'SEED1.5-VL：148.8 tok/box (COCO)', en: 'SEED1.5-VL: 148.8 tok/box (COCO)' }, cls: 'crimson', alpha: e07 * raceP },
        { pos: [-1.4, -0.88, 0.5], text: { 'zh-CN': 'Rex-Omni：7.6 tok/box（缩短近 20×）', en: 'Rex-Omni: 7.6 tok/box (~20× shorter)' }, cls: 'cyan', alpha: e07 * raceP },
      );
    }
    if (e08 > 0.1) {
      projectedAnchors.push(
        { pos: [0, 1.85, 0.2], text: { 'zh-CN': '1000 × 1000 统一相对坐标平面（按 x0 升序）', en: '1000 × 1000 relative coord plane (x0 ascending)' }, cls: '', alpha: e08 },
      );
    }
    return { projectedAnchors };
  }

  return { group, update };
}
