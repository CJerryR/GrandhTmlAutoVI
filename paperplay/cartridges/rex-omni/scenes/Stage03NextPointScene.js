/**
 * Rex-Omni Stage 03 Scenes (100% localP-driven):
 *   - stage03_point_vp: Object/GUI Pointing & Visual Prompting
 *   - stage03_ocr_pose: Curved OCR Polygon & 17-Joint Pose Skeleton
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
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import { clamp, easeOutCubic, smoothstep } from '../../../toolkits/three/math.js';
import {
  createHologramMaterial,
  createLaserBeamMaterial,
  makeBoxGeometry,
  makeCircleRingGeometry,
  makeMultiRectGeometry,
  makeNextPointStageTexture,
  makeQuadGeometry,
  makeSphereGeometry,
} from './_shared.js';

const pxToW = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];

export const Stage03PointVPScene = {
  id: 'stage03_point_vp',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 42,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    this._texPoint = makeNextPointStageTexture('point');
    this._texVp = makeNextPointStageTexture('vp');
    this._plateMat = new MeshBasicMaterial({ map: this._texPoint, transparent: true, opacity: 1 });
    scene.add(new Mesh(makeQuadGeometry(7.2, 4.5), this._plateMat));

    this._podMat = createHologramMaterial('#ff6a1a', 0.95);
    const pod = new Mesh(makeBoxGeometry(0.4, 0.24, 0.4), this._podMat);
    pod.position.set(3.4, 1.8, 2.2);
    scene.add(pod);

    this._beamGeo = new BufferGeometry();
    this._beamGeo.setAttribute('position', new BufferAttribute(new Float32Array([3.4, 1.8, 2.2, 0, 0, 0.08]), 3));
    this._beamGeo.setAttribute('aAlong', new BufferAttribute(new Float32Array([0, 1]), 1));
    this._beamMat = createLaserBeamMaterial('#ff6a1a');
    scene.add(new Line(this._beamGeo, this._beamMat));

    const btnPts = [pxToW(250, 217), pxToW(520, 339), pxToW(785, 466)];
    this._rings = btnPts.map(([x, y]) => {
      const m = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
      const l = new LineSegments(makeCircleRingGeometry(0.28, 32, 0.09), m);
      l.position.set(x, y, 0);
      scene.add(l);
      return { line: l, mat: m, x, y };
    });

    this._cupCenters = [
      pxToW(180, 250), pxToW(355, 410), pxToW(530, 250), pxToW(705, 410), pxToW(860, 250),
    ];
    this._vpRefMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0 });
    this._vpMatchMat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
    scene.add(
      new LineSegments(
        makeMultiRectGeometry([[this._cupCenters[0][0] - 0.45, this._cupCenters[0][1] - 0.42, this._cupCenters[0][0] + 0.45, this._cupCenters[0][1] + 0.42]], 0.1),
        this._vpRefMat
      ),
      new LineSegments(
        makeMultiRectGeometry(this._cupCenters.slice(1).map(([x, y]) => [x - 0.45, y - 0.42, x + 0.45, y + 0.42]), 0.1),
        this._vpMatchMat
      )
    );
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    this._podMat.uniforms.uTime.value = globalT;
    this._beamMat.uniforms.uTime.value = globalT;
    this._beamMat.uniforms.uOpacity.value = 0.85;

    const targetPt = new Vector3(0, 0, 0.1);
    const anchors = [];

    if (localP < 0.48) {
      if (this._plateMat.map !== this._texPoint) {
        this._plateMat.map = this._texPoint;
        this._plateMat.needsUpdate = true;
      }
      const p = easeOutCubic(smoothstep(0.02, 0.42, localP));
      this._rings.forEach((r, i) => {
        const rp = clamp((p - i * 0.25) * 2.2, 0, 1);
        r.mat.opacity = rp;
        r.line.scale.setScalar(0.8 + 0.25 * rp);
      });
      const idx = Math.min(2, Math.floor(p * 3));
      targetPt.set(this._rings[idx].x, this._rings[idx].y, 0.1);
      this._vpRefMat.opacity = 0;
      this._vpMatchMat.opacity = 0;

      this._r.camera.position.set(-1.1, 2.0, 7.1);
      this._r.camera.lookAt(-0.4, 0.1, 0);
      this._r.camera.updateMatrixWorld();

      const pA = this._r.projectToScreen(new Vector3(this._rings[1].x, this._rings[1].y + 0.55, 0.15));
      anchors.push({
        id: 'point',
        x: pA.x,
        y: pA.y,
        label: ctx.lang === 'zh' ? 'Pointing：<508><530> 直接点中按钮' : 'Pointing: <508><530> clicks UI target',
        color: '#ff6a1a',
        opacity: p,
      });
    } else {
      if (this._plateMat.map !== this._texVp) {
        this._plateMat.map = this._texVp;
        this._plateMat.needsUpdate = true;
      }
      this._rings.forEach((r) => (r.mat.opacity = 0));
      const p = easeOutCubic(smoothstep(0.5, 0.94, localP));
      this._vpRefMat.opacity = clamp(p * 2.5, 0, 1);
      this._vpMatchMat.opacity = clamp((p - 0.35) * 2.2, 0, 1);
      const idx = Math.min(4, Math.floor(p * 5));
      targetPt.set(this._cupCenters[idx][0], this._cupCenters[idx][1], 0.1);

      this._r.camera.position.set(0.2, 2.05, 7.2);
      this._r.camera.lookAt(0, 0, 0);
      this._r.camera.updateMatrixWorld();

      const pRef = this._r.projectToScreen(new Vector3(this._cupCenters[0][0], this._cupCenters[0][1] + 0.68, 0.15));
      const pMatch = this._r.projectToScreen(new Vector3(this._cupCenters[2][0], this._cupCenters[2][1] + 0.68, 0.15));
      anchors.push(
        { id: 'vp_ref', x: pRef.x, y: pRef.y, label: ctx.lang === 'zh' ? '示例框编码进文本：<12><412><339><568>' : 'Prompt box as text: <12><412><339><568>', color: '#00e5ff' },
        { id: 'vp_match', x: pMatch.x, y: pMatch.y, label: ctx.lang === 'zh' ? '零外挂特征匹配头找出同类' : 'Matches all cups without extra head', color: '#ff6a1a', opacity: this._vpMatchMat.opacity }
      );
    }

    const posAttr = this._beamGeo.getAttribute('position');
    posAttr.setXYZ(1, targetPt.x, targetPt.y, targetPt.z);
    posAttr.needsUpdate = true;

    this._r.setPostParams({ time: globalT });
    this._r.render();
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};

export const Stage03OcrPoseScene = {
  id: 'stage03_ocr_pose',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 42,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    this._texOcr = makeNextPointStageTexture('ocr');
    this._texPose = makeNextPointStageTexture('pose');
    this._plateMat = new MeshBasicMaterial({ map: this._texOcr, transparent: true, opacity: 1 });
    scene.add(new Mesh(makeQuadGeometry(7.2, 4.5), this._plateMat));

    this._polyPts = [];
    for (let i = 0; i <= 8; i++) {
      const ang = -0.58 + (i / 8) * 1.16;
      this._polyPts.push(pxToW(512 + Math.sin(ang) * 355, 560 - Math.cos(ang) * 355));
    }
    for (let i = 8; i >= 0; i--) {
      const ang = -0.58 + (i / 8) * 1.16;
      this._polyPts.push(pxToW(512 + Math.sin(ang) * 280, 560 - Math.cos(ang) * 280));
    }
    this._polyPts.push(this._polyPts[0]);
    const polyArr = new Float32Array(this._polyPts.length * 3);
    this._polyPts.forEach((p, i) => {
      polyArr[i * 3] = p[0]; polyArr[i * 3 + 1] = p[1]; polyArr[i * 3 + 2] = 0.12;
    });
    const polyGeo = new BufferGeometry();
    polyGeo.setAttribute('position', new BufferAttribute(polyArr, 3));
    this._polyMat = new LineBasicMaterial({ color: 0xa855f7, transparent: true, opacity: 0 });
    scene.add(new Line(polyGeo, this._polyMat));

    this._skelGroup = new Group();
    scene.add(this._skelGroup);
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
    this._sMat = new LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 });
    this._skelGroup.add(new LineSegments(sGeo, this._sMat));
    const dotGeo = makeSphereGeometry(0.075, 10, 8);
    this._dotMat = createHologramMaterial('#00e5ff', 0.95);
    jRaw.forEach(([x, y]) => {
      const m = new Mesh(dotGeo, this._dotMat);
      m.position.set(x, y, 0.14);
      this._skelGroup.add(m);
    });
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const anchors = [];
    if (localP < 0.5) {
      if (this._plateMat.map !== this._texOcr) {
        this._plateMat.map = this._texOcr;
        this._plateMat.needsUpdate = true;
      }
      const p = easeOutCubic(smoothstep(0.03, 0.44, localP));
      this._polyMat.opacity = p;
      this._skelGroup.visible = false;

      this._r.camera.position.set(1.1, 1.8, 6.8);
      this._r.camera.lookAt(0.25, -0.05, 0);
      this._r.camera.updateMatrixWorld();

      const pA = this._r.projectToScreen(new Vector3(0, 1.38, 0.15));
      anchors.push({
        id: 'ocr',
        x: pA.x,
        y: pA.y,
        label: ctx.lang === 'zh' ? '弯曲 OCR 多边形 · TotalText 56.6 F1' : 'Curved OCR Polygon · TotalText 56.6 F1',
        color: '#a855f7',
        opacity: p,
      });
    } else {
      if (this._plateMat.map !== this._texPose) {
        this._plateMat.map = this._texPose;
        this._plateMat.needsUpdate = true;
      }
      this._polyMat.opacity = 0;
      const p = easeOutCubic(smoothstep(0.52, 0.94, localP));
      this._skelGroup.visible = true;
      this._sMat.opacity = p;
      this._dotMat.uniforms.uOpacity.value = p;
      this._dotMat.uniforms.uTime.value = globalT;

      this._r.camera.position.set(0, 1.9, 6.8);
      this._r.camera.lookAt(0, 0.1, 0);
      this._r.camera.updateMatrixWorld();

      const pA = this._r.projectToScreen(new Vector3(0, 1.88, 0.16));
      anchors.push({
        id: 'pose',
        x: pA.x,
        y: pA.y,
        label: ctx.lang === 'zh' ? 'JSON 框 + 17 语义关节 · AP10K 30.1' : 'JSON Box + 17 Joints · AP10K 30.1',
        color: '#22c55e',
        opacity: p,
      });
    }

    this._r.setPostParams({ time: globalT });
    this._r.render();
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
