/**
 * Rex-Omni Stage 07 Scene (100% localP-driven):
 *   - stage07_ablation: Table 15 matched-sample precision lens (+0.5) & linear latency cost chart
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  Vector3,
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import { easeOutCubic, lerp, smoothstep } from '../../../toolkits/three/math.js';
import {
  createHologramMaterial,
  makeCircleRingGeometry,
  makeRectWireGeometry,
  makeSphereGeometry,
} from './_shared.js';

export const Stage07AblationScene = {
  id: 'stage07_ablation',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 43,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    const micro = new Group();
    micro.position.set(-2.0, 0.1, 0);
    scene.add(micro);
    const lensMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.85 });
    this._lensOut = new LineSegments(makeCircleRingGeometry(1.7, 64, 0.1), lensMat);
    this._lensIn = new LineSegments(makeCircleRingGeometry(1.5, 64, 0.12), lensMat);
    micro.add(this._lensOut, this._lensIn);

    this._sftBox = new LineSegments(makeRectWireGeometry(-0.92, -0.66, 0.92, 0.66, 0.16), new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.95 }));
    this._grpoBox = new LineSegments(makeRectWireGeometry(-0.90, -0.64, 0.90, 0.64, 0.22), new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.95 }));
    micro.add(this._sftBox, this._grpoBox);

    this._chart = new Group();
    this._chart.position.set(2.1, -0.1, 0);
    scene.add(this._chart);
    const axisGeo = new BufferGeometry();
    axisGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1.5, -1.2, 0, 1.8, -1.2, 0, -1.5, -1.2, 0, -1.5, 1.5, 0]), 3));
    this._chart.add(new LineSegments(axisGeo, new LineBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0.85 })));

    const pts = [[-1.3, -1.0, 0.08], [-0.45, -0.4, 0.08], [0.55, 0.35, 0.08], [1.6, 1.3, 0.08]];
    const cGeo = new BufferGeometry();
    cGeo.setAttribute('position', new BufferAttribute(new Float32Array(pts.flat()), 3));
    this._chart.add(new Line(cGeo, new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.95 })));

    const nGeo = makeSphereGeometry(0.11, 12, 10);
    this._nMat = createHologramMaterial('#fbbf24', 0.95);
    pts.forEach(([x, y, z]) => {
      const m = new Mesh(nGeo, this._nMat);
      m.position.set(x, y, z);
      this._chart.add(m);
    });
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const alignP = easeOutCubic(smoothstep(0.04, 0.35, localP));
    this._lensOut.rotation.z = globalT * 0.25;
    this._lensIn.rotation.z = -globalT * 0.35;
    this._sftBox.position.x = -0.6 * (1 - alignP) - 0.03;
    this._grpoBox.position.x = 0.6 * (1 - alignP) + 0.03;

    const chartP = easeOutCubic(smoothstep(0.5, 0.78, localP));
    this._chart.visible = chartP > 0.01;
    this._chart.scale.set(1, Math.max(0.05, chartP), 1);
    this._nMat.uniforms.uOpacity.value = 0.95 * chartP;
    this._nMat.uniforms.uTime.value = globalT;

    const panP = smoothstep(0.45, 0.62, localP);
    this._r.camera.position.set(lerp(-1.4, 1.5, panP), lerp(1.4, 1.6, panP), lerp(6.4, 6.8, panP));
    this._r.camera.lookAt(lerp(-1.4, 1.3, panP), 0, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({ time: globalT });
    this._r.render();

    const p1 = this._r.projectToScreen(new Vector3(-2.0, 2.02, 0.2));
    const p2 = this._r.projectToScreen(new Vector3(-2.0, -1.85, 0.2));
    const p3 = this._r.projectToScreen(new Vector3(2.1, 1.55, 0.2));
    ctx.setAnchors([
      { id: 'delta', x: p1.x, y: p1.y, label: ctx.lang === 'zh' ? '匹配框精度仅差 +0.5（63.0 → 63.5）' : 'Matched precision delta: +0.5 (63.0 → 63.5)', color: '#fbbf24', opacity: alignP },
      { id: 'disc', x: p2.x, y: p2.y, label: ctx.lang === 'zh' ? 'SFT 给定位底子 · GRPO 给行为自律' : 'SFT = Precision · GRPO = Discipline', color: '#00e5ff', opacity: alignP },
      { id: 'lat', x: p3.x, y: p3.y, label: ctx.lang === 'zh' ? '410+ 框耗时 >16s（线性增长代价）' : '410+ boxes: >16s (Linear trade-off)', color: '#fbbf24', opacity: chartP },
    ]);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
