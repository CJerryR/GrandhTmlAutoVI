/**
 * Puzzle3DScene — Three.js 3D drag-and-snap Interactive Gate scene.
 * Strictly deterministic: zero Math.random(), zero Date.now(), zero rAF, zero global seconds.
 * Supports:
 *   - Interactive mode: pointer drag of the cyan 3D block into the violet socket -> magnetic snap -> unlock()
 *   - Export / Auto-Demo mode (?export=1 or Skip/Watch Demo): deterministic simulated cursor & snap along localP
 */
import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Vector3,
} from '../../../toolkits/three/three.js';
import { createRenderer } from '../../../toolkits/three/createRenderer.js';
import {
  clamp,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuart,
  lerp,
  mulberry32,
  smoothstep,
} from '../../../toolkits/three/math.js';

function createWireframeBox(w, h, d, color, opacity = 0.85) {
  const hw = w / 2;
  const hh = h / 2;
  const hd = d / 2;
  const v = [
    [-hw, -hh, -hd], [hw, -hh, -hd], [hw, -hh, -hd], [hw, hh, -hd],
    [hw, hh, -hd], [-hw, hh, -hd], [-hw, hh, -hd], [-hw, -hh, -hd],
    [-hw, -hh, hd], [hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd],
    [hw, hh, hd], [-hw, hh, hd], [-hw, hh, hd], [-hw, -hh, hd],
    [-hw, -hh, -hd], [-hw, -hh, hd], [hw, -hh, -hd], [hw, -hh, hd],
    [hw, hh, -hd], [hw, hh, hd], [-hw, hh, -hd], [-hw, hh, hd],
  ];
  const pos = new Float32Array(v.length * 3);
  v.forEach((p, i) => {
    pos[i * 3] = p[0];
    pos[i * 3 + 1] = p[1];
    pos[i * 3 + 2] = p[2];
  });
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const mat = new LineBasicMaterial({ color, transparent: true, opacity });
  return new Line(geo, mat);
}

function createRing(radius, segs, color) {
  const pos = new Float32Array((segs + 1) * 3);
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    pos[i * 3] = Math.cos(a) * radius;
    pos[i * 3 + 1] = Math.sin(a) * radius;
    pos[i * 3 + 2] = 0;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  const mat = new LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
  });
  return new Line(geo, mat);
}

export default {
  id: 'puzzle_3d',

  mount(container, ctx) {
    this._container = container;
    this._r = createRenderer(container, {
      background: '#070a12',
      fov: 42,
      enableBloom: !ctx.isExportMode,
      enablePost: true,
    });
    this._r.camera.position.set(0, 1.35, 8.6);
    this._r.camera.lookAt(0, 0.1, 0);

    const { scene } = this._r;

    // Deterministic background starfield
    const rng = mulberry32(4096);
    const starPos = new Float32Array(180 * 3);
    for (let i = 0; i < 180; i++) {
      starPos[i * 3] = (rng() - 0.5) * 22;
      starPos[i * 3 + 1] = (rng() - 0.5) * 12;
      starPos[i * 3 + 2] = -3 - rng() * 12;
    }
    const starGeo = new BufferGeometry();
    starGeo.setAttribute('position', new Float32BufferAttribute(starPos, 3));
    this._stars = new Points(
      starGeo,
      new PointsMaterial({ color: 0x64748b, size: 0.06, transparent: true, opacity: 0.6 })
    );
    scene.add(this._stars);

    // Subtle floor grid
    const gridVerts = [];
    for (let x = -8; x <= 8; x += 1) {
      gridVerts.push(x, -1.9, -6, x, -1.9, 4);
    }
    for (let z = -6; z <= 4; z += 1) {
      gridVerts.push(-8, -1.9, z, 8, -1.9, z);
    }
    const gridGeo = new BufferGeometry();
    gridGeo.setAttribute('position', new Float32BufferAttribute(gridVerts, 3));
    this._grid = new Line(
      gridGeo,
      new LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.45 })
    );
    scene.add(this._grid);

    // Query Block (Left draggable piece)
    this._queryGroup = new Group();
    this._queryMat = new MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.86,
    });
    this._queryMesh = new Mesh(new BoxGeometry(1.25, 1.25, 1.25), this._queryMat);
    this._queryWire = createWireframeBox(1.34, 1.34, 1.34, 0xbae6fd, 0.95);
    this._queryGroup.add(this._queryMesh, this._queryWire);
    scene.add(this._queryGroup);

    // Target Socket (Right fixed cavity)
    this._slotGroup = new Group();
    this._slotMat = new MeshBasicMaterial({
      color: 0x8b5cf6,
      transparent: true,
      opacity: 0.24,
      side: DoubleSide,
    });
    this._slotMesh = new Mesh(new BoxGeometry(1.48, 1.48, 1.48), this._slotMat);
    this._slotWire = createWireframeBox(1.56, 1.56, 1.56, 0xc4b5fd, 0.95);
    this._slotGroup.add(this._slotMesh, this._slotWire);
    this._slotGroup.position.set(2.35, 0.1, 0);
    scene.add(this._slotGroup);

    // Horizontal alignment guide beam
    const guideGeo = new BufferGeometry();
    guideGeo.setAttribute(
      'position',
      new Float32BufferAttribute([-2.35, 0.1, 0, 2.35, 0.1, 0], 3)
    );
    this._guideMat = new LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
    });
    this._guideLine = new Line(guideGeo, this._guideMat);
    scene.add(this._guideLine);

    // Snap shockwave ring
    this._snapRing = createRing(1.0, 48, 0x34d399);
    this._snapRing.position.set(2.35, 0.1, 0.05);
    scene.add(this._snapRing);

    // Simulated cursor plane for ?export=1 auto-demo
    const cursorGeo = new PlaneGeometry(0.28, 0.28);
    this._cursorMat = new MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0,
      side: DoubleSide,
    });
    this._demoCursor = new Mesh(cursorGeo, this._cursorMat);
    this._demoCursor.rotation.z = Math.PI / 4;
    scene.add(this._demoCursor);

    // Interactive drag state (only used when gate is locked in interactive mode)
    this._dragPos = new Vector3(-2.35, 0.1, 0);
    this._dragging = false;
    this._snappedInteractive = false;
    this._unlockFn = null;
    this._pointerDisposers = [];
  },

  onGateEnter(gate, unlock) {
    this._unlockFn = unlock;
    this._snappedInteractive = false;
    this._dragPos.set(-2.35, 0.1, 0);
    this._bindDragHandlers();
  },

  _bindDragHandlers() {
    this._unbindDragHandlers();
    const canvas = this._r.canvas;
    canvas.style.cursor = 'grab';

    const onDown = (e) => {
      const world = this._r.screenToPlaneZ(e.clientX, e.clientY, 0);
      if (world.distanceTo(this._dragPos) < 1.35) {
        this._dragging = true;
        canvas.style.cursor = 'grabbing';
        canvas.setPointerCapture?.(e.pointerId);
      }
    };

    const onMove = (e) => {
      if (!this._dragging || this._snappedInteractive) return;
      const world = this._r.screenToPlaneZ(e.clientX, e.clientY, 0);
      this._dragPos.set(clamp(world.x, -4.5, 4.5), clamp(world.y, -2.2, 2.5), 0);

      const dist = this._dragPos.distanceTo(this._slotGroup.position);
      if (dist < 0.72) {
        this._snappedInteractive = true;
        this._dragging = false;
        this._dragPos.copy(this._slotGroup.position);
        canvas.style.cursor = 'default';
        this._unbindDragHandlers();
        if (this._unlockFn) {
          const fn = this._unlockFn;
          this._unlockFn = null;
          fn({ skipped: false });
        }
      }
    };

    const onUp = () => {
      if (this._dragging) {
        this._dragging = false;
        canvas.style.cursor = 'grab';
      }
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    this._pointerDisposers.push(
      () => canvas.removeEventListener('pointerdown', onDown),
      () => canvas.removeEventListener('pointermove', onMove),
      () => window.removeEventListener('pointerup', onUp)
    );
  },

  _unbindDragHandlers() {
    this._pointerDisposers.forEach((fn) => fn());
    this._pointerDisposers = [];
    if (this._r?.canvas) this._r.canvas.style.cursor = 'default';
  },

  resize(w, h) {
    this._r?.resize(w, h);
  },

  update(localP, globalT, ctx) {
    const isGateBeat = ctx.hasActiveGate;
    const isAutoDemo = ctx.mode === 'export' && isGateBeat;

    let qx = -2.35;
    let qy = 0.1;
    let snapFactor = 0;
    let ringExpand = 0;
    let showCursor = false;

    if (!isGateBeat) {
      // Beat 1: Deterministic entrance & gentle presentation
      const enter = easeOutCubic(smoothstep(0.0, 0.55, localP));
      qx = lerp(-4.8, -2.35, enter);
      qy = lerp(-1.4, 0.1, enter) + Math.sin(localP * Math.PI * 2) * 0.12;
      this._slotGroup.position.set(lerp(4.8, 2.35, enter), 0.1, 0);
      this._queryGroup.rotation.set(localP * 1.1, localP * 1.6, 0);
      this._slotGroup.rotation.set(-localP * 0.6, -localP * 1.2, 0);
      this._guideMat.opacity = smoothstep(0.4, 0.85, localP) * 0.65;
    } else if (isAutoDemo) {
      // Beat 2 in ?export=1 or Skip/Watch Demo: 100% deterministic drag & magnetic snap
      this._slotGroup.position.set(2.35, 0.1, 0);
      const dragP = easeInOutCubic(smoothstep(0.14, 0.66, localP));
      qx = lerp(-2.35, 2.35, dragP);
      qy = 0.1 + Math.sin(dragP * Math.PI) * 0.55;
      snapFactor = smoothstep(0.64, 0.72, localP);
      ringExpand = smoothstep(0.66, 0.96, localP);
      showCursor = localP > 0.08 && localP < 0.76;
      this._demoCursor.position.set(qx + 0.35, qy - 0.38, 0.95);
      this._queryGroup.rotation.set(lerp(0.35, 0, snapFactor), lerp(0.5, 0, snapFactor), 0);
      this._slotGroup.rotation.set(0, lerp(0.35, 0, snapFactor), 0);
      this._guideMat.opacity = lerp(0.65, 0.15, snapFactor);
    } else if (ctx.gateLocked) {
      // Beat 2 Interactive Gate locked: controlled directly by user pointer drag
      this._slotGroup.position.set(2.35, 0.1, 0);
      qx = this._dragPos.x;
      qy = this._dragPos.y;
      const dist = this._dragPos.distanceTo(this._slotGroup.position);
      snapFactor = clamp(1 - (dist - 0.7) / 2.2, 0, 0.45);
      this._queryGroup.rotation.set(0.25, 0.4, 0);
      this._slotGroup.rotation.set(0, 0.25, 0);
      this._guideMat.opacity = 0.7;
    } else {
      // Beat 2 Interactive unlocked: show snapped celebratory emerald alignment
      this._slotGroup.position.set(2.35, 0.1, 0);
      qx = 2.35;
      qy = 0.1;
      snapFactor = 1;
      ringExpand = smoothstep(0.15, 0.9, localP);
      this._queryGroup.rotation.set(0, localP * Math.PI * 0.5, 0);
      this._slotGroup.rotation.set(0, localP * Math.PI * 0.5, 0);
      this._guideMat.opacity = 0.15;
    }

    this._queryGroup.position.set(qx, qy, 0);
    const baseColor = new Color(0x22d3ee).lerp(new Color(0x34d399), snapFactor);
    this._queryMat.color.copy(baseColor);
    this._slotMat.color.copy(new Color(0x8b5cf6).lerp(new Color(0x34d399), snapFactor));
    this._slotMat.opacity = lerp(0.24, 0.48, snapFactor);

    this._cursorMat.opacity = showCursor ? 0.92 : 0;

    if (ringExpand > 0.001) {
      const s = lerp(0.9, 3.2, easeOutQuart(ringExpand));
      this._snapRing.scale.set(s, s, 1);
      this._snapRing.material.opacity = (1 - ringExpand) * 0.95;
    } else {
      this._snapRing.material.opacity = 0;
    }

    // Gentle deterministic camera sway driven by localP (zero wall-clock)
    this._r.camera.position.set(
      Math.sin(localP * Math.PI) * 0.45,
      1.35 + Math.cos(localP * Math.PI) * 0.12,
      8.6 - snapFactor * 0.7
    );
    this._r.camera.lookAt(lerp(0, 1.15, snapFactor), 0.1, 0);
    this._r.camera.updateMatrixWorld();

    this._r.setPostParams({
      bloomStrength: 0.38 + snapFactor * 0.25,
      flash: ringExpand > 0 && ringExpand < 0.2 ? (1 - ringExpand / 0.2) * 0.18 : 0,
      grain: 0.03,
      vig: 0.28,
      time: globalT,
    });
    this._r.render();

    // 3D -> 2D in-scene annotations (avoid pill overlap when snapped together)
    const qScreen = this._r.projectToScreen(new Vector3(qx, snapFactor > 0.7 ? qy - 1.25 : qy + 1.05, 0));
    const sScreen = this._r.projectToScreen(new Vector3(this._slotGroup.position.x, 1.25, 0));
    ctx.setAnchors([
      {
        id: 'query',
        x: qScreen.x,
        y: qScreen.y,
        label: ctx.lang === 'zh' ? 'Query 特征块' : 'Query Feature Block',
        sublabel: snapFactor > 0.8 ? 'ALIGNED' : 'DRAG',
        color: snapFactor > 0.8 ? '#34d399' : '#22d3ee',
        visible: qScreen.visible,
      },
      {
        id: 'slot',
        x: sScreen.x,
        y: sScreen.y,
        label: ctx.lang === 'zh' ? 'Target 网格槽位' : 'Target Grid Slot',
        sublabel: snapFactor > 0.8 ? 'cos=0.98' : 'SLOT',
        color: snapFactor > 0.8 ? '#34d399' : '#a78bfa',
        visible: sScreen.visible,
      },
    ]);
  },

  unmount() {
    this._unbindDragHandlers();
    this._r?.dispose();
    this._r = null;
  },
};
