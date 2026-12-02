/**
 * Rex-Omni Stage 08 Scene (100% localP-driven):
 *   - stage08_finale: 6-card zero-shot omni benchmark gallery -> 420-particle vortex finale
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
  Vector3,
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import { easeOutCubic, lerp, mulberry32, smoothstep, timeEnvelope } from '../../../toolkits/three/math.js';
import {
  createGlowPointMaterial,
  makeCircleRingGeometry,
  makeQuadGeometry,
  makeRectWireGeometry,
  makeStageCardTexture,
} from './_shared.js';

export const Stage08FinaleScene = {
  id: 'stage08_finale',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 46,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;
    const rng = mulberry32(808);

    this._galleryGroup = new Group();
    scene.add(this._galleryGroup);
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
    this._stages = specs.map((s, i) => {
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
      this._galleryGroup.add(sg);
      return { sg, mat, fMat, baseY: sg.position.y, idx: i };
    });

    this._finaleGroup = new Group();
    scene.add(this._finaleGroup);
    this._r1Mat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.8 });
    this._r2Mat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.6 });
    this._r1 = new LineSegments(makeCircleRingGeometry(1.5, 72, 0), this._r1Mat);
    this._r2 = new LineSegments(makeCircleRingGeometry(2.5, 84, -0.15), this._r2Mat);
    this._finaleGroup.add(this._r1, this._r2);

    this._COUNT = 420;
    const pos = new Float32Array(this._COUNT * 3);
    const col = new Float32Array(this._COUNT * 3);
    const siz = new Float32Array(this._COUNT);
    this._meta = [];
    const cO = new Color('#ff6a1a');
    const cC = new Color('#00e5ff');
    for (let i = 0; i < this._COUNT; i++) {
      this._meta.push({ angle: rng() * Math.PI * 2, rad: 1.4 + rng() * 5.6, z: (rng() - 0.5) * 3.0, speed: 0.35 + rng() * 0.5 });
      const c = i % 2 === 0 ? cO : cC;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      siz[i] = 0.75 + rng() * 1.05;
    }
    this._pGeo = new BufferGeometry();
    this._pGeo.setAttribute('position', new BufferAttribute(pos, 3));
    this._pGeo.setAttribute('aColor', new BufferAttribute(col, 3));
    this._pGeo.setAttribute('aSize', new BufferAttribute(siz, 1));
    this._pMat = createGlowPointMaterial();
    this._finaleGroup.add(new Points(this._pGeo, this._pMat));
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const galEnv = timeEnvelope(localP, 0.0, 0.08, 0.48, 0.58);
    this._galleryGroup.visible = galEnv > 0.01;
    this._stages.forEach((st) => {
      st.mat.opacity = 0.94 * galEnv;
      st.fMat.opacity = 0.82 * galEnv;
      st.sg.position.y = st.baseY + Math.sin(globalT * 1.5 + st.idx) * 0.06;
    });

    const finIn = easeOutCubic(smoothstep(0.52, 0.76, localP));
    this._finaleGroup.visible = finIn > 0.01;
    this._r1.rotation.z = globalT * 0.3;
    this._r2.rotation.z = -globalT * 0.2;
    this._r1Mat.opacity = 0.8 * finIn;
    this._r2Mat.opacity = 0.58 * finIn;

    const pAttr = this._pGeo.getAttribute('position');
    for (let i = 0; i < this._COUNT; i++) {
      const m = this._meta[i];
      const a = m.angle + globalT * m.speed * 0.4 + finIn * 2.0;
      const r = m.rad * (1 - 0.6 * finIn);
      pAttr.setXYZ(i, Math.cos(a) * r, Math.sin(a) * r, m.z * (1 - 0.7 * finIn));
    }
    pAttr.needsUpdate = true;
    this._pMat.uniforms.uOpacity.value = finIn;
    this._pMat.uniforms.uTime.value = globalT;
    this._pMat.uniforms.uPx.value = this._r.getSize().pixelRatio;

    this._r.camera.position.set(0, lerp(1.8, 0.7, finIn), lerp(9.4, 10.8, finIn));
    this._r.camera.lookAt(0, 0, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({ time: globalT });
    this._r.render();

    const anchors = [];
    if (galEnv > 0.1) {
      const p = this._r.projectToScreen(new Vector3(0, 2.35, 0.2));
      anchors.push({
        id: 'omni',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? '单一 3B 模型零改动通吃 9+ 感知基准' : 'One 3B model sweeps 9+ perception benchmarks',
        color: '#00e5ff',
        opacity: galEnv,
      });
    } else if (finIn > 0.4) {
      const p = this._r.projectToScreen(new Vector3(0, 0, 0.2));
      anchors.push({
        id: 'finale',
        x: p.x,
        y: p.y,
        label: 'Rex-Omni 3B · arXiv:2510.12798 (IDEA)',
        sublabel: '22M SFT + 66K GRPO',
        color: '#ff6a1a',
        opacity: finIn,
      });
    }
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
