/**
 * Rex-Omni Stage 04 Scenes (100% localP-driven):
 *   - stage04_grounding_ref: SpaCy adjective razor + Molmo Point & SAM Mask
 *   - stage04_pointing_22m: Min-area rotated rect diagonal center + 22M SFT convergence ring
 */
import {
  BufferAttribute,
  BufferGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import { easeOutCubic, smoothstep, timeEnvelope } from '../../../toolkits/three/math.js';
import {
  createHologramMaterial,
  makeCircleRingGeometry,
  makeDataEngineTexture,
  makeMultiRectGeometry,
  makeQuadGeometry,
  makeRectWireGeometry,
  makeSphereGeometry,
} from './_shared.js';

const pxToW = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];

export const Stage04GroundingRefScene = {
  id: 'stage04_grounding_ref',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 43,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    this._texLemons = makeDataEngineTexture('lemons');
    this._texRef = makeDataEngineTexture('referring');
    this._plateMat = new MeshBasicMaterial({ map: this._texLemons, transparent: true, opacity: 1 });
    scene.add(new Mesh(makeQuadGeometry(7.2, 4.5), this._plateMat));

    const lemonCoords = [[250, 240], [470, 230], [720, 245], [310, 420], [560, 430], [780, 410]].map(([x, y]) => pxToW(x, y));
    this._lemonBoxMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
    scene.add(
      new LineSegments(
        makeMultiRectGeometry(lemonCoords.map(([x, y]) => [x - 0.52, y - 0.36, x + 0.52, y + 0.36]), 0.09),
        this._lemonBoxMat
      )
    );

    const razorGeo = new BufferGeometry();
    razorGeo.setAttribute('position', new BufferAttribute(new Float32Array([0, -2.3, 0.14, 0, 2.3, 0.14]), 3));
    this._razorMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
    this._razorLine = new LineSegments(razorGeo, this._razorMat);
    scene.add(this._razorLine);

    const [p3x, p3y] = pxToW(520, 340);
    this._p3x = p3x;
    this._pinMat = createHologramMaterial('#ff6a1a', 1.0);
    this._pinMesh = new Mesh(makeSphereGeometry(0.14, 12, 10), this._pinMat);
    this._pinMesh.position.set(p3x, p3y + 0.15, 0.18);

    this._samStencilMat = createHologramMaterial('#00e5ff', 0.48);
    this._samStencil = new Mesh(makeQuadGeometry(0.85, 2.45), this._samStencilMat);
    this._samStencil.position.set(p3x, p3y - 0.1, 0.11);

    this._refBoxMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0 });
    this._refBox = new LineSegments(makeRectWireGeometry(p3x - 0.46, p3y - 1.38, p3x + 0.46, p3y + 1.18, 0.14), this._refBoxMat);
    scene.add(this._pinMesh, this._samStencil, this._refBox);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const anchors = [];
    this._lemonBoxMat.opacity = 0;
    this._razorMat.opacity = 0;
    this._pinMesh.visible = false;
    this._samStencil.visible = false;
    this._refBoxMat.opacity = 0;

    if (localP < 0.5) {
      if (this._plateMat.map !== this._texLemons) {
        this._plateMat.map = this._texLemons;
        this._plateMat.needsUpdate = true;
      }
      const cutP = smoothstep(0.16, 0.36, localP);
      this._lemonBoxMat.opacity = 0.95;
      this._lemonBoxMat.color.setHex(cutP > 0.5 ? 0xff6a1a : 0xff2a4b);
      this._razorMat.opacity = timeEnvelope(localP, 0.14, 0.18, 0.34, 0.4);
      this._razorLine.position.x = -3.6 + cutP * 7.2;

      this._r.camera.position.set(-1.0, 2.15, 7.2);
      this._r.camera.lookAt(0, 0, 0);
      this._r.camera.updateMatrixWorld();

      const pTop = this._r.projectToScreen(new Vector3(0, 2.48, 0.16));
      anchors.push({
        id: 'spacy',
        x: pTop.x,
        y: pTop.y,
        label:
          cutP > 0.5
            ? ctx.lang === 'zh' ? 'SpaCy 滤掉形容词 → 仅标 "lemon" ✓（3M 干净标签）' : 'SpaCy strips adjective → clean "lemon" ✓ (3M)'
            : ctx.lang === 'zh' ? '原始 "green lemon" ✕ → DINO-X 误框黄柠檬' : 'Raw "green lemon" ✕ → DINO-X mislabels yellow',
        color: cutP > 0.5 ? '#22c55e' : '#ff2a4b',
      });
    } else {
      if (this._plateMat.map !== this._texRef) {
        this._plateMat.map = this._texRef;
        this._plateMat.needsUpdate = true;
      }
      const pPin = easeOutCubic(smoothstep(0.52, 0.64, localP));
      const pSam = easeOutCubic(smoothstep(0.64, 0.78, localP));
      const pBox = easeOutCubic(smoothstep(0.76, 0.92, localP));
      this._pinMesh.visible = pPin > 0.05;
      this._pinMat.uniforms.uOpacity.value = pPin;
      this._samStencil.visible = pSam > 0.05;
      this._samStencilMat.uniforms.uOpacity.value = 0.48 * pSam;
      this._samStencilMat.uniforms.uTime.value = globalT;
      this._refBoxMat.opacity = pBox;

      this._r.camera.position.set(1.0, 2.15, 7.2);
      this._r.camera.lookAt(0, 0, 0);
      this._r.camera.updateMatrixWorld();

      const pTop = this._r.projectToScreen(new Vector3(this._p3x, 2.45, 0.18));
      anchors.push({
        id: 'molmo_sam',
        x: pTop.x,
        y: pTop.y,
        label: ctx.lang === 'zh' ? 'Molmo 指点 → SAM 掩码 → 自动关联外接框（3M）' : 'Molmo Point → SAM Mask → Box Link (3M)',
        color: '#00e5ff',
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

export const Stage04Pointing22MScene = {
  id: 'stage04_pointing_22m',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 43,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    this._plateMat = new MeshBasicMaterial({ map: makeDataEngineTexture('banana'), transparent: true, opacity: 1 });
    scene.add(new Mesh(makeQuadGeometry(7.2, 4.5), this._plateMat));

    const [bx, by] = pxToW(500, 320);
    this._bx = bx;
    this._by = by;
    this._naiveMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
    scene.add(new LineSegments(makeRectWireGeometry(bx - 1.85, by - 1.0, bx + 1.85, by + 1.0, 0.08), this._naiveMat));
    const xGeo = new BufferGeometry();
    xGeo.setAttribute('position', new BufferAttribute(new Float32Array([bx - 0.18, by - 0.18, 0.12, bx + 0.18, by + 0.18, 0.12, bx - 0.18, by + 0.18, 0.12, bx + 0.18, by - 0.18, 0.12]), 3));
    scene.add(new LineSegments(xGeo, this._naiveMat));

    this._rotGroup = new Group();
    const [rx, ry] = pxToW(475, 270);
    this._rx = rx;
    this._ry = ry;
    this._rotGroup.position.set(rx, ry, 0.14);
    this._rotMat = new LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 });
    this._rotGroup.add(new LineSegments(makeRectWireGeometry(-1.95, -0.58, 1.95, 0.58, 0), this._rotMat));
    const diagGeo = new BufferGeometry();
    diagGeo.setAttribute('position', new BufferAttribute(new Float32Array([-1.95, -0.58, 0.02, 1.95, 0.58, 0.02, -1.95, 0.58, 0.02, 1.95, -0.58, 0.02]), 3));
    this._diagMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0 });
    this._rotGroup.add(new LineSegments(diagGeo, this._diagMat));
    this._hitDotMat = createHologramMaterial('#22c55e', 1.0);
    this._rotGroup.add(new Mesh(makeSphereGeometry(0.12, 12, 10), this._hitDotMat));
    scene.add(this._rotGroup);

    this._r22Mat = new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
    this._r22 = new LineSegments(makeCircleRingGeometry(2.1, 72, 0.25), this._r22Mat);
    scene.add(this._r22);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const anchors = [];
    if (localP < 0.6) {
      const pNaive = easeOutCubic(smoothstep(0.02, 0.2, localP));
      const pRot = easeOutCubic(smoothstep(0.24, 0.52, localP));
      this._plateMat.opacity = 1;
      this._naiveMat.opacity = pNaive * (1 - 0.5 * pRot);
      this._rotGroup.visible = pRot > 0.02;
      this._rotGroup.rotation.z = 0.42 * pRot;
      this._rotMat.opacity = pRot;
      this._diagMat.opacity = pRot;
      this._hitDotMat.uniforms.uOpacity.value = pRot;
      this._r22Mat.opacity = 0;

      this._r.camera.position.set(-0.75, 2.0, 6.8);
      this._r.camera.lookAt(0, 0, 0);
      this._r.camera.updateMatrixWorld();

      const pN = this._r.projectToScreen(new Vector3(this._bx, this._by - 0.48, 0.18));
      const pR = this._r.projectToScreen(new Vector3(this._rx, this._ry + 1.08, 0.18));
      anchors.push(
        { id: 'naive', x: pN.x, y: pN.y, label: ctx.lang === 'zh' ? '普通框中心落在物体外 ✕' : 'Naive box center falls outside ✕', color: '#ff2a4b', opacity: pNaive },
        { id: 'rot', x: pR.x, y: pR.y, label: ctx.lang === 'zh' ? '最小旋转矩形对角交点命中内部 ✓（5M）' : 'Min-rotated rect diagonal hits inside ✓ (5M)', color: '#22c55e', opacity: pRot }
      );
    } else {
      const pStack = easeOutCubic(smoothstep(0.62, 0.92, localP));
      this._plateMat.opacity = 1 - 0.65 * pStack;
      this._naiveMat.opacity = 0;
      this._rotGroup.visible = false;
      this._r22Mat.opacity = pStack;
      this._r22.rotation.z = globalT * 0.6;

      this._r.camera.position.set(0, 2.9, 8.5);
      this._r.camera.lookAt(0, 0, 0);
      this._r.camera.updateMatrixWorld();

      const pC = this._r.projectToScreen(new Vector3(0, 0, 0.3));
      anchors.push({
        id: 'sft_22m',
        x: pC.x,
        y: pC.y,
        label: ctx.lang === 'zh' ? '8.9M 公开 + 13M 自产 = 22M Stage-1 SFT' : '8.9M Public + 13M Engines = 22M SFT',
        color: '#fbbf24',
        opacity: pStack,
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
