/**
 * Stage 07 (S25–S26, 157–170s): WHY IT WORKS & SPEED REALITY CHECK with bilingual `projectedAnchors`.
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
} from '../../vendor/three-and-postprocessing.js';
import { easeOutCubic, timeEnvelope, timeProgress } from '../math.js';
import { createHologramMaterial } from '../shaders/hologramShaders.js';
import {
  makeCircleRingGeometry,
  makeRectWireGeometry,
  makeSphereGeometry,
} from './geomHelpers.js';

export function createStage07Ablation() {
  const group = new Group();

  const micro = new Group();
  micro.position.set(-2.0, 0.1, 0);
  group.add(micro);
  const lensMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 });
  const lensOut = new LineSegments(makeCircleRingGeometry(1.7, 64, 0.1), lensMat);
  const lensIn = new LineSegments(makeCircleRingGeometry(1.5, 64, 0.12), lensMat);
  micro.add(lensOut, lensIn);

  const sftMat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.95 });
  const grpoMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.95 });
  const sftBox = new LineSegments(makeRectWireGeometry(-0.92, -0.66, 0.92, 0.66, 0.16), sftMat);
  const grpoBox = new LineSegments(makeRectWireGeometry(-0.90, -0.64, 0.90, 0.64, 0.22), grpoMat);
  micro.add(sftBox, grpoBox);

  const chart = new Group();
  chart.position.set(2.1, -0.1, 0);
  group.add(chart);
  const axisGeo = new BufferGeometry();
  axisGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1.5, -1.2, 0, 1.8, -1.2, 0, -1.5, -1.2, 0, -1.5, 1.5, 0]), 3));
  const axisMat = new LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.85 });
  chart.add(new LineSegments(axisGeo, axisMat));

  const pts = [[-1.3, -1.0, 0.08], [-0.45, -0.4, 0.08], [0.55, 0.35, 0.08], [1.6, 1.3, 0.08]];
  const cGeo = new BufferGeometry();
  cGeo.setAttribute('position', new BufferAttribute(new Float32Array(pts.flat()), 3));
  const cMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 });
  chart.add(new Line(cGeo, cMat));

  const nGeo = makeSphereGeometry(0.11, 12, 10);
  const nMat = createHologramMaterial('#fbbf24', 0.95);
  pts.forEach(([x, y, z]) => {
    const m = new Mesh(nGeo, nMat);
    m.position.set(x, y, z);
    chart.add(m);
  });

  function update(t, elapsed) {
    const env = timeEnvelope(t, 156.6, 157.4, 169.4, 170.3);
    group.visible = env > 0.005;
    if (!group.visible) return { projectedAnchors: [] };

    const alignP = easeOutCubic(timeProgress(t, 157.5, 161.2));
    lensOut.rotation.z = elapsed * 0.25;
    lensIn.rotation.z = -elapsed * 0.35;
    lensMat.opacity = 0.85 * env;
    sftMat.opacity = 0.95 * env;
    grpoMat.opacity = 0.95 * env;
    sftBox.position.x = -0.6 * (1 - alignP) - 0.03;
    grpoBox.position.x = 0.6 * (1 - alignP) + 0.03;

    const chartP = easeOutCubic(timeProgress(t, 164.0, 167.2));
    chart.visible = chartP > 0.01;
    chart.scale.set(1, Math.max(0.05, chartP), 1);
    axisMat.opacity = 0.85 * env * chartP;
    cMat.opacity = 0.95 * env * chartP;
    nMat.uniforms.uOpacity.value = 0.95 * env * chartP;
    nMat.uniforms.uTime.value = elapsed;

    return {
      projectedAnchors: [
        { pos: [-2.0, 2.02, 0.2], text: { 'zh-CN': '匹配框精度仅差 +0.5（63.0 → 63.5）', en: 'Matched precision delta: +0.5 (63.0 → 63.5)' }, cls: 'gold', alpha: env * alignP },
        { pos: [-2.0, -1.85, 0.2], text: { 'zh-CN': 'SFT 给定位底子 · GRPO 给行为自律', en: 'SFT = Precision · GRPO = Discipline' }, cls: 'cyan', alpha: env * alignP },
        { pos: [2.1, 1.55, 0.2], text: { 'zh-CN': '410+ 框耗时 >16s（线性增长代价）', en: '410+ boxes: >16s (Linear trade-off)' }, cls: 'gold', alpha: env * chartP },
      ],
    };
  }

  return { group, update };
}
