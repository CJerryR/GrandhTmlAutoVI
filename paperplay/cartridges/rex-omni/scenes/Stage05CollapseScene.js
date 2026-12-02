/**
 * Rex-Omni Stage 05 Scene (100% localP-driven):
 *   - stage05_sft_collapse: Teacher-Forcing rail drop -> Duplicate loop (15.3%) -> >95% Giant Box (20.5%)
 *     with Dolly Zoom, Dutch Tilt, and deterministic film glitch.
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
import { easeOutCubic, lerp, mulberry32, smoothstep } from '../../../toolkits/three/math.js';
import {
  createHologramMaterial,
  createLargeBoxWarningMaterial,
  makeBoxGeometry,
  makeMultiRectGeometry,
  makeParkingLotTexture,
  makeQuadGeometry,
} from './_shared.js';

export const Stage05CollapseScene = {
  id: 'stage05_sft_collapse',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 44,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;
    const rng = mulberry32(505);

    this._plateMat = new MeshBasicMaterial({ map: makeParkingLotTexture(), transparent: true, opacity: 1 });
    scene.add(new Mesh(makeQuadGeometry(7.2, 4.5), this._plateMat));

    this._railGroup = new Group();
    this._railMat = createHologramMaterial('#fbbf24', 0.95);
    const rTop = new Mesh(makeBoxGeometry(6.8, 0.1, 0.14), this._railMat);
    const rBot = new Mesh(makeBoxGeometry(6.8, 0.1, 0.14), this._railMat);
    rTop.position.set(0, 0.55, 0.28);
    rBot.position.set(0, -0.55, 0.28);
    this._head = new Mesh(makeBoxGeometry(0.62, 1.32, 0.24), this._railMat);
    this._railGroup.add(rTop, rBot, this._head);
    scene.add(this._railGroup);

    const dupRects = [];
    for (let i = 0; i < 16; i++) {
      const ox = (rng() - 0.5) * 0.28;
      const oy = (rng() - 0.5) * 0.22;
      dupRects.push([-1.85 + ox, -0.35 + oy, -0.75 + ox, 0.45 + oy]);
    }
    this._dupMat = new LineBasicMaterial({ color: 0xff2a4b, transparent: true, opacity: 0 });
    this._dupBoxes = new LineSegments(makeMultiRectGeometry(dupRects, 0.14), this._dupMat);
    scene.add(this._dupBoxes);

    this._largeMat = createLargeBoxWarningMaterial();
    const largeMesh = new Mesh(makeQuadGeometry(6.95, 4.35), this._largeMat);
    largeMesh.position.z = 0.2;
    scene.add(largeMesh);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const glideP = smoothstep(0.02, 0.26, localP);
    const snapP = easeOutCubic(smoothstep(0.28, 0.42, localP));
    this._railGroup.visible = snapP < 0.99;
    this._head.position.set(-2.7 + glideP * 5.4, 0, 0.32);
    this._railGroup.position.y = -snapP * 4.5;
    this._railGroup.rotation.z = snapP * 0.35;
    this._railMat.uniforms.uOpacity.value = 0.95 * (1 - snapP);
    this._railMat.uniforms.uTime.value = globalT;

    const dupP = smoothstep(0.52, 0.64, localP);
    this._dupMat.opacity = dupP * 0.96;
    this._dupBoxes.position.set(
      Math.sin(globalT * 32.0) * 0.06 * dupP,
      Math.cos(globalT * 26.0) * 0.05 * dupP,
      0
    );

    const largeP = smoothstep(0.76, 0.86, localP);
    this._largeMat.uniforms.uTime.value = globalT;
    this._largeMat.uniforms.uOpacity.value = largeP;

    // Dolly Zoom + Dutch Tilt
    const roll = lerp(0, -0.09, dupP) + lerp(0, 0.15, largeP);
    const fov = lerp(44, 53, dupP) - lerp(0, 14, largeP);
    this._r.camera.fov = fov;
    this._r.camera.updateProjectionMatrix();
    this._r.camera.position.set(lerp(-1.2, 0.2, largeP), lerp(2.1, 1.65, dupP), lerp(7.5, 5.6, dupP * (1 - largeP)));
    this._r.camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    this._r.camera.lookAt(lerp(0, -0.6, dupP * (1 - largeP)), 0, 0);
    this._r.camera.updateMatrixWorld();

    const glitch = 0.35 * dupP + 0.65 * largeP;
    this._r.setPostParams({
      bloomStrength: 0.42 + glitch * 0.26,
      ca: 0.0007 + glitch * 0.0042,
      glitch,
      grain: 0.04 + glitch * 0.025,
      time: globalT,
    });
    this._r.render();

    const anchors = [];
    if (snapP < 0.7) {
      const p = this._r.projectToScreen(new Vector3(this._head.position.x, 1.18, 0.35));
      anchors.push({
        id: 'tf_rail',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? 'Teacher Forcing 真值导轨（训练态）' : 'Teacher-Forcing GT Rail (Training)',
        color: '#fbbf24',
        opacity: 1 - snapP,
      });
    }
    if (dupP > 0.1) {
      const p = this._r.projectToScreen(new Vector3(-1.3, 0.98, 0.22));
      anchors.push({
        id: 'dup',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? '连续复读重影框 ×16 · VisDrone 15.3%' : 'Duplicate loop ×16 · VisDrone 15.3%',
        color: '#ff2a4b',
        opacity: dupP,
      });
    }
    if (largeP > 0.1) {
      const p = this._r.projectToScreen(new Vector3(0, -1.88, 0.26));
      anchors.push({
        id: 'giant',
        x: p.x,
        y: p.y,
        label: ctx.lang === 'zh' ? '>95% 面积吞屏巨框 · Dense200 20.5%' : '>95%-area giant box · Dense200 20.5%',
        color: '#ff2a4b',
        opacity: largeP,
      });
    }
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
