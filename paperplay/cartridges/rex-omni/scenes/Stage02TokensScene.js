/**
 * Rex-Omni Stage 02 Scenes (100% localP-driven):
 *   - stage02_tokens: 15 atomic digit tokens -> 4 dedicated coord tokens (with Interactive Gate + ?export=1 auto-demo!)
 *   - stage02_plane: 7.6 vs 148.8 tok/box efficiency race & 1000x1000 unified coordinate plane
 */
import {
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  Vector3,
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import {
  easeInOutCubic,
  easeOutCubic,
  mulberry32,
  smoothstep,
  timeEnvelope,
} from '../../../toolkits/three/math.js';
import {
  createHologramMaterial,
  createTargetPlaneMaterial,
  makeBoxGeometry,
  makeCircleRingGeometry,
  makeQuadGeometry,
} from './_shared.js';

export const Stage02TokensScene = {
  id: 'stage02_tokens',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 44,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;
    const rng = mulberry32(202);

    this._atomMat = createHologramMaterial('#ff2a4b', 0.88);
    const atomGeo = makeBoxGeometry(0.32, 0.32, 0.32);
    this._atoms = [];
    for (let i = 0; i < 15; i++) {
      const m = new Mesh(atomGeo, this._atomMat);
      const sx = (i - 7) * 0.48;
      const sy = Math.sin(i * 1.1) * 0.55 + 0.45;
      const sz = (rng() - 0.5) * 0.7;
      m.position.set(sx, sy, sz);
      scene.add(m);
      this._atoms.push({ mesh: m, sx, sy, sz });
    }

    this._chipMat = createHologramMaterial('#ff6a1a', 0.96);
    const chipGeo = makeBoxGeometry(0.84, 0.48, 0.18);
    this._chips = [];
    for (let i = 0; i < 4; i++) {
      const m = new Mesh(chipGeo, this._chipMat);
      m.position.set((i - 1.5) * 1.12, 0.2, 0.2);
      scene.add(m);
      this._chips.push(m);
    }

    this._magMat = new LineBasicMaterial({ color: 0x00e5ff, transparent: true, opacity: 0.75 });
    this._magRing = new LineSegments(makeCircleRingGeometry(2.3, 64, 0), this._magMat);
    scene.add(this._magRing);

    this._unlockFn = null;
    this._onClick = null;
  },

  onGateEnter(_gate, unlock) {
    this._unlockFn = unlock;
    this._r.canvas.style.cursor = 'pointer';
    this._onClick = () => {
      this._r.canvas.style.cursor = 'default';
      if (this._onClick) {
        this._r.canvas.removeEventListener('pointerdown', this._onClick);
        this._onClick = null;
      }
      if (this._unlockFn) {
        const fn = this._unlockFn;
        this._unlockFn = null;
        fn({ skipped: false });
      }
    };
    this._r.canvas.addEventListener('pointerdown', this._onClick);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    let compP = 0;
    if (ctx.mode === 'export' || ctx.gateUnlocked) {
      compP = easeInOutCubic(smoothstep(0.28, 0.76, localP));
    } else if (ctx.gateLocked) {
      compP = 0.08;
    } else {
      compP = easeInOutCubic(smoothstep(0.28, 0.76, localP));
    }

    this._atoms.forEach((a, idx) => {
      const tx = ((idx % 4) - 1.5) * 1.12;
      a.mesh.position.set(
        a.sx * (1 - compP) + tx * compP,
        a.sy * (1 - compP) + 0.2 * compP,
        a.sz * (1 - compP) + 0.2 * compP
      );
      a.mesh.rotation.x = globalT * 1.4 + idx;
      a.mesh.scale.setScalar(Math.max(0.01, 1 - compP));
    });
    this._atomMat.uniforms.uOpacity.value = 0.88 * (1 - compP);
    this._atomMat.uniforms.uTime.value = globalT;

    this._chipMat.uniforms.uOpacity.value = 0.96 * compP;
    this._chipMat.uniforms.uTime.value = globalT;
    this._chips.forEach((c) => c.scale.setScalar(Math.max(0.01, compP)));

    this._magRing.rotation.z = globalT * 1.2;
    this._magMat.opacity = 0.75 * (1 - Math.abs(compP - 0.5) * 1.4);

    this._r.camera.position.set(-0.8 + compP * 0.8, 1.75, 7.9);
    this._r.camera.lookAt(0, 0.15, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({
      bloomStrength: 0.42 + (1 - Math.abs(compP - 0.5) * 2) * 0.2,
      time: globalT,
    });
    this._r.render();

    const pTop = this._r.projectToScreen(new Vector3(0, 1.55, 0.2));
    ctx.setAnchors([
      {
        id: 'tok_compress',
        x: pTop.x,
        y: pTop.y,
        label:
          compP < 0.5
            ? ctx.lang === 'zh'
              ? '旧格式：15 个原子数字 + 分隔符 token'
              : 'Old format: 15 atomic digit + separator tokens'
            : ctx.lang === 'zh'
              ? 'Rex-Omni：4 个专用坐标 token <x0><y0><x1><y1>'
              : 'Rex-Omni: 4 special coord tokens <x0><y0><x1><y1>',
        color: compP < 0.5 ? '#ff2a4b' : '#00e5ff',
      },
    ]);
  },

  unmount() {
    if (this._onClick && this._r?.canvas) {
      this._r.canvas.removeEventListener('pointerdown', this._onClick);
    }
    this._r?.dispose();
    this._r = null;
  },
};

export const Stage02PlaneScene = {
  id: 'stage02_plane',

  mount(container, ctx) {
    this._r = createRenderer(container, {
      background: '#08090b',
      fov: 44,
      enableBloom: !ctx.isExportMode,
    });
    const { scene } = this._r;

    this._raceGroup = new Group();
    this._seedMat = createHologramMaterial('#ff2a4b', 0.88);
    this._rexMat = createHologramMaterial('#00e5ff', 0.96);
    this._seedBar = new Mesh(makeBoxGeometry(6.0, 0.42, 0.3), this._seedMat);
    this._rexBar = new Mesh(makeBoxGeometry(0.36, 0.42, 0.3), this._rexMat);
    this._seedBar.position.set(0, 0.85, 0.4);
    this._rexBar.position.set(-2.82, -0.35, 0.4);
    this._raceGroup.add(this._seedBar, this._rexBar);
    scene.add(this._raceGroup);

    this._planeMat = createTargetPlaneMaterial();
    this._planeMesh = new Mesh(makeQuadGeometry(7.2, 4.5), this._planeMat);
    this._planeMesh.rotation.x = -0.32;
    scene.add(this._planeMesh);
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const raceEnv = timeEnvelope(localP, 0.0, 0.08, 0.45, 0.54);
    this._raceGroup.visible = raceEnv > 0.01;
    const raceP = easeOutCubic(smoothstep(0.04, 0.4, localP));
    this._seedBar.scale.x = Math.max(0.02, raceP);
    this._seedBar.position.x = -3.0 + 3.0 * raceP;
    this._rexBar.scale.x = Math.max(0.02, Math.min(1, raceP * 4.0));
    this._seedMat.uniforms.uOpacity.value = 0.88 * raceEnv;
    this._rexMat.uniforms.uOpacity.value = 0.96 * raceEnv;
    this._seedMat.uniforms.uTime.value = globalT;
    this._rexMat.uniforms.uTime.value = globalT;

    const planeEnv = smoothstep(0.48, 0.6, localP);
    this._planeMesh.visible = planeEnv > 0.01;
    this._planeMat.uniforms.uOpacity.value = 0.92 * planeEnv;
    this._planeMat.uniforms.uTime.value = globalT;
    this._planeMat.uniforms.uScanY.value = localP * 2.2;

    this._r.camera.position.set(1.2 * (1 - planeEnv), 1.8 + planeEnv * 1.1, 8.1);
    this._r.camera.lookAt(0, 0.1, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({ time: globalT });
    this._r.render();

    const anchors = [];
    if (raceEnv > 0.1) {
      const p1 = this._r.projectToScreen(new Vector3(1.5, 1.38, 0.5));
      const p2 = this._r.projectToScreen(new Vector3(-1.4, -0.88, 0.5));
      anchors.push(
        { id: 'seed', x: p1.x, y: p1.y, label: 'SEED1.5-VL: 148.8 tok/box (COCO)', color: '#ff2a4b', opacity: raceEnv * raceP },
        { id: 'rex', x: p2.x, y: p2.y, label: ctx.lang === 'zh' ? 'Rex-Omni：7.6 tok/box（缩短近 20×）' : 'Rex-Omni: 7.6 tok/box (~20× shorter)', color: '#00e5ff', opacity: raceEnv * raceP }
      );
    }
    if (planeEnv > 0.1) {
      const p3 = this._r.projectToScreen(new Vector3(0, 1.85, 0.2));
      anchors.push({
        id: 'plane',
        x: p3.x,
        y: p3.y,
        label: ctx.lang === 'zh' ? '1000 × 1000 统一相对坐标平面（按 x0 升序）' : '1000 × 1000 relative coord plane (x0 ascending)',
        color: '#ff6a1a',
        opacity: planeEnv,
      });
    }
    ctx.setAnchors(anchors);
  },

  unmount() {
    this._r?.dispose();
    this._r = null;
  },
};
