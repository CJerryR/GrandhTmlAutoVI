/**
 * Rex-Omni Stage 06 Scene (100% localP-driven):
 *   - stage06_grpo_purge: 8-rollout glass proof-sheet fan-out -> cyan reward sweep -> curl-noise shatter -> 60-car clean lock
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
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  lerp,
  mulberry32,
  smoothstep,
  timeEnvelope,
} from '../../../toolkits/three/math.js';
import {
  createCurlShatterMaterial,
  createGrpoSweepPlaneMaterial,
  makeMultiRectGeometry,
  makeParkingLotTexture,
  makeQuadGeometry,
  makeRectWireGeometry,
} from './_shared.js';

const pxToW = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];

export const Stage06GrpoPurgeScene = {
  id: 'stage06_grpo_purge',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 46,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;
    const rng = mulberry32(606);

    this._basePlateMat = new MeshBasicMaterial({ map: makeParkingLotTexture(), transparent: true, opacity: 1 });
    const basePlate = new Mesh(makeQuadGeometry(7.2, 4.5), this._basePlateMat);
    basePlate.position.z = -0.05;
    scene.add(basePlate);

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
    this._slices = [];
    for (let i = 0; i < 8; i++) {
      const isGood = goodSet.has(i);
      const sg = new Group();
      const frameMat = new LineBasicMaterial({ color: isGood ? 0x00e5ff : 0xff2a4b, transparent: true, opacity: 0.55 });
      const contentMat = new LineBasicMaterial({ color: isGood ? 0x00e5ff : 0xff2a4b, transparent: true, opacity: 0.85 });
      sg.add(new LineSegments(borderGeo, frameMat), new LineSegments(isGood ? cleanGeo : badGeo, contentMat));
      scene.add(sg);
      this._slices.push({ index: i, isGood, isWinner: i === 4, group: sg, frameMat, contentMat });
    }

    const PCOUNT = 2800;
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
    this._shatterMat = createCurlShatterMaterial();
    this._shatterPts = new Points(shatterGeo, this._shatterMat);
    scene.add(this._shatterPts);

    this._sweepMat = createGrpoSweepPlaneMaterial();
    this._sweepMesh = new Mesh(makeQuadGeometry(1.8, 5.4), this._sweepMat);
    this._sweepMesh.rotation.y = Math.PI * 0.5;
    scene.add(this._sweepMesh);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const splitP = easeOutCubic(smoothstep(0.01, 0.18, localP));
    const sweepP = smoothstep(0.25, 0.53, localP);
    const mergeP = easeInOutCubic(smoothstep(0.55, 0.72, localP));
    const spread = splitP * (1.0 - mergeP);
    const sweepZ = -4.0 + sweepP * 8.2;

    this._basePlateMat.opacity = 0.28 + 0.72 * mergeP;

    this._slices.forEach((s) => {
      const baseZ = (s.index - 3.5) * 0.92;
      s.group.position.z = baseZ * spread + 0.06;
      const passed = clamp((sweepZ - baseZ) * 0.95, 0, 1);
      let alpha = 1.0;
      if (!s.isGood) alpha *= 1.0 - passed;
      else if (!s.isWinner) alpha *= 1.0 - mergeP;
      s.frameMat.opacity = (s.isWinner ? 0.9 : 0.45) * alpha;
      s.contentMat.opacity = (s.isWinner ? 0.98 : 0.65) * alpha;
      s.group.visible = alpha > 0.01;
    });

    const shatterEnv = timeEnvelope(localP, 0.22, 0.28, 0.54, 0.64);
    this._shatterPts.visible = shatterEnv > 0.01;
    this._shatterMat.uniforms.uSweepZ.value = sweepZ;
    this._shatterMat.uniforms.uOpacity.value = shatterEnv;
    this._shatterMat.uniforms.uTime.value = globalT;
    this._shatterMat.uniforms.uPx.value = this._r.getSize().pixelRatio;

    const sweepVis = timeEnvelope(localP, 0.24, 0.28, 0.52, 0.56);
    this._sweepMesh.visible = sweepVis > 0.01;
    this._sweepMesh.position.z = sweepZ;
    this._sweepMat.uniforms.uTime.value = globalT;
    this._sweepMat.uniforms.uOpacity.value = sweepVis;

    const camX = lerp(-4.8, 4.2, sweepP) * (1 - mergeP);
    this._r.camera.position.set(camX, lerp(2.7, 2.2, mergeP), lerp(7.6, 7.2, mergeP));
    this._r.camera.lookAt(0, 0, 0);
    this._r.camera.updateMatrixWorld();

    const dFlash = Math.abs(localP - 0.58);
    const flash = dFlash < 0.04 ? Math.exp(-dFlash * dFlash * 1800) * 0.28 : 0;
    this._r.setPostParams({
      bloomStrength: 0.42 + flash * 1.4,
      flash,
      time: globalT,
    });
    this._r.render();

    const anchors = [];
    if (mergeP < 0.5 && splitP > 0.1) {
      const p = this._r.projectToScreen(new Vector3(0, 2.55, 0));
      anchors.push({
        id: 'rollouts',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? 'GRPO G=8 采样轨 · Box IoU F1 几何打分' : 'GRPO G=8 Rollouts · Box IoU F1 Scoring',
        color: '#00e5ff',
        opacity: splitP * (1 - mergeP * 2),
      });
    } else if (mergeP >= 0.5) {
      const p = this._r.projectToScreen(new Vector3(0, 2.55, 0.2));
      anchors.push({
        id: 'locked',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? '60 辆小车精准锁定 · Dense200: 60.2 → 78.4' : '60 cars locked · Dense200: 60.2 → 78.4',
        color: '#00e5ff',
        opacity: (mergeP - 0.5) * 2,
      });
    }
    if (sweepVis > 0.1) {
      const p = this._r.projectToScreen(new Vector3(0, -2.4, 0.2));
      anchors.push({
        id: 'purge',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? '低分故障轨 A_i < 0 碎裂剔除' : 'Low-reward glitches (A_i < 0) purged',
        color: '#ff2a4b',
        opacity: sweepVis,
      });
    }
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
