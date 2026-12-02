/**
 * Rex-Omni Stage 01 Scenes (100% localP-driven, zero hardcoded global seconds):
 *   - stage01_gap: Apple Desk (Grounding DINO boxes all 8 vs Standard MLLM drifting on red apples)
 *   - stage01_ce_loss: 3D Cross-Entropy Loss Bar Diorama (<33>-><32> vs <100>-><1000>)
 */
import {
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  Vector3,
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import { easeOutCubic, lerp, smoothstep, timeEnvelope } from '../../../toolkits/three/math.js';
import {
  createHologramMaterial,
  makeAppleTableTexture,
  makeBoxGeometry,
  makeMultiRectGeometry,
  makeQuadGeometry,
  makeRectWireGeometry,
} from './_shared.js';

export const Stage01GapScene = {
  id: 'stage01_gap',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 44,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    const plateGroup = new Group();
    scene.add(plateGroup);
    this._plateMat = new MeshBasicMaterial({
      map: makeAppleTableTexture(),
      transparent: true,
      opacity: 1,
    });
    plateGroup.add(new Mesh(makeQuadGeometry(7.2, 4.5), this._plateMat));
    plateGroup.add(
      new LineSegments(
        makeRectWireGeometry(-3.62, -2.27, 3.62, 2.27, 0.02),
        new LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0.72 })
      )
    );

    const pxToWorld = (px, py) => [(px / 1024 - 0.5) * 7.2, (0.5 - py / 640) * 4.5];
    const apples = [
      { px: 185, py: 230, red: false }, { px: 395, py: 215, red: true },
      { px: 615, py: 235, red: false }, { px: 825, py: 220, red: false },
      { px: 215, py: 445, red: true }, { px: 435, py: 455, red: false },
      { px: 650, py: 435, red: true }, { px: 845, py: 455, red: false },
    ];

    const allRects = apples.map((a) => {
      const [x, y] = pxToWorld(a.px, a.py);
      return [x - 0.42, y - 0.42, x + 0.42, y + 0.42];
    });
    this._detMat = new LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
    plateGroup.add(new LineSegments(makeMultiRectGeometry(allRects, 0.08), this._detMat));

    const redRects = apples
      .filter((a) => a.red)
      .map((a) => {
        const [x, y] = pxToWorld(a.px, a.py);
        return [x - 0.46, y - 0.46, x + 0.46, y + 0.46];
      });
    this._mllmMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
    this._mllmBoxes = new LineSegments(makeMultiRectGeometry(redRects, 0.1), this._mllmMat);
    plateGroup.add(this._mllmBoxes);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const enter = smoothstep(0.0, 0.14, localP);
    this._plateMat.opacity = enter;

    const dinoEnv = timeEnvelope(localP, 0.2, 0.28, 0.56, 0.64);
    this._detMat.opacity = dinoEnv * 0.96;

    const mllmEnv = smoothstep(0.62, 0.72, localP);
    this._mllmMat.opacity = mllmEnv * 0.96;
    this._mllmBoxes.position.set(
      Math.sin(localP * Math.PI * 12) * 0.26 * mllmEnv,
      Math.cos(localP * Math.PI * 10) * 0.18 * mllmEnv,
      0
    );

    const camX = lerp(0, lerp(-1.4, 1.4, smoothstep(0.55, 0.72, localP)), smoothstep(0.18, 0.32, localP));
    this._r.camera.position.set(camX, 2.05, lerp(8.9, 7.6, smoothstep(0.18, 0.35, localP)));
    this._r.camera.lookAt(camX * 0.65, 0, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({ time: globalT, grain: 0.035, vig: 0.32 });
    this._r.render();

    const anchors = [];
    if (dinoEnv > 0.1) {
      const pTop = this._r.projectToScreen(new Vector3(0, 2.48, 0.1));
      anchors.push({
        id: 'dino',
        x: pTop.x,
        y: pTop.y,
        label: ctx.lang === 'zh' ? 'Grounding DINO：框全 8 颗苹果（忽略 "red"）' : 'Grounding DINO: boxes all 8 apples (ignores "red")',
        color: '#38bdf8',
        opacity: dinoEnv,
      });
    }
    if (mllmEnv > 0.1) {
      const pTop = this._r.projectToScreen(new Vector3(0, 2.48, 0.1));
      anchors.push({
        id: 'mllm',
        x: pTop.x,
        y: pTop.y,
        label: ctx.lang === 'zh' ? '常规 MLLM：听懂 "red"，但坐标漂移脱靶' : 'Standard MLLM: understands "red", boxes drift',
        color: '#ff2a4b',
        opacity: mllmEnv,
      });
    }
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};

export const Stage01CELossScene = {
  id: 'stage01_ce_loss',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 45,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    this._ceHighMat = createHologramMaterial('#ff2a4b', 0.94);
    this._ceLowMat = createHologramMaterial('#fbbf24', 0.92);
    this._ceHighBar = new Mesh(makeBoxGeometry(0.95, 3.5, 0.95), this._ceHighMat);
    this._ceLowBar = new Mesh(makeBoxGeometry(0.95, 0.52, 0.95), this._ceLowMat);
    this._ceHighBar.position.set(-2.1, 0.35, 0.2);
    this._ceLowBar.position.set(2.1, -1.14, 0.2);
    scene.add(this._ceHighBar, this._ceLowBar);

    const greenMat = new LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.9 });
    const redWireMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0.9 });
    const ambWireMat = new LineBasicMaterial({ color: 0xfbbf24, transparent: true, opacity: 0.9 });
    scene.add(
      new LineSegments(makeRectWireGeometry(-2.9, -2.0, -1.3, -0.95, 0.6), greenMat),
      new LineSegments(makeRectWireGeometry(-2.83, -1.97, -1.23, -0.92, 0.65), redWireMat),
      new LineSegments(makeRectWireGeometry(1.3, -2.0, 2.0, -1.3, 0.6), greenMat),
      new LineSegments(makeRectWireGeometry(1.3, -2.0, 3.6, -0.4, 0.65), ambWireMat)
    );
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const grow = easeOutCubic(smoothstep(0.05, 0.45, localP));
    this._ceHighBar.scale.y = Math.max(0.02, grow);
    this._ceHighBar.position.y = -1.4 + 1.75 * grow;
    this._ceLowBar.scale.y = Math.max(0.02, grow);
    this._ceLowBar.position.y = -1.4 + 0.26 * grow;
    this._ceHighMat.uniforms.uTime.value = globalT;
    this._ceLowMat.uniforms.uTime.value = globalT;

    this._r.camera.position.set(Math.sin(localP * Math.PI) * 0.35, 2.0, 8.6);
    this._r.camera.lookAt(0, 0.25, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({ time: globalT, grain: 0.035, vig: 0.32 });
    this._r.render();

    const pL = this._r.projectToScreen(new Vector3(-2.1, 2.38, 0.3));
    const pR = this._r.projectToScreen(new Vector3(2.1, -0.35, 0.3));
    ctx.setAnchors([
      {
        id: 'ce_high',
        x: pL.x,
        y: pL.y,
        label: ctx.lang === 'zh' ? '<33>→<32> 仅差 1 格：CE 满额惩罚' : '<33>→<32> (1 bin off): MAX CE loss',
        color: '#ff2a4b',
        opacity: grow,
      },
      {
        id: 'ce_low',
        x: pR.x,
        y: pR.y,
        label: ctx.lang === 'zh' ? '<100>→<1000> 飞出半屏：仅错 1 个 token' : '<100>→<1000> (huge err): 1 token err',
        color: '#fbbf24',
        opacity: grow,
      },
    ]);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
