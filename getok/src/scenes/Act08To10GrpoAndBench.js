import * as THREE from 'three';
import {
  timeEnvelope,
  timeProgress,
  easeOutCubic,
  seededRandom,
} from '../math.js';
import { LANDSCAPE_VERT, LANDSCAPE_FRAG } from '../shaders/landscapeShaders.js';

function makeLabelSprite(line1, line2, colorStr = '#eef2f8') {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 112;
  const ctx = c.getContext('2d');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 34px JetBrains Mono, monospace';
  ctx.fillStyle = colorStr;
  ctx.fillText(line1, 128, 38);
  if (line2) {
    ctx.font = '600 22px JetBrains Mono, monospace';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(line2, 128, 82);
  }
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.55, 0.68, 1);
  return { sp, mat };
}

/**
 * Chapters 08 -> 10 (96.0s - 131.0s):
 * - Ch 08 (96.0-113.0s): Dual 3D GRPO Mountains (1D Cliff Plunge -> Horizontal Whip -> 2D Summit Hold)
 * - Ch 09 (113.0-121.0s): Table 11 Reward Ablations
 * - Ch 10 (121.0-131.0s): 3D SOTA Benchmark Scoreboard Pillars (Low-Angle Hero)
 */
export function createAct08To10GrpoAndBench(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const grpoGroup = new THREE.Group();
  const terrainGeo = new THREE.PlaneGeometry(4.7, 4.7, 72, 72);
  terrainGeo.rotateX(-Math.PI / 2);

  const leftMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSide: { value: -1.0 }, uReveal: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: LANDSCAPE_VERT,
    fragmentShader: LANDSCAPE_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const leftMesh = new THREE.Mesh(terrainGeo, leftMat);
  leftMesh.position.set(-2.9, -0.35, 0);
  grpoGroup.add(leftMesh);

  const rightMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSide: { value: 1.0 }, uReveal: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: LANDSCAPE_VERT,
    fragmentShader: LANDSCAPE_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const rightMesh = new THREE.Mesh(terrainGeo, rightMat);
  rightMesh.position.set(2.9, -0.35, 0);
  grpoGroup.add(rightMesh);

  const divMat = new THREE.LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  grpoGroup.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.4, -2.6), new THREE.Vector3(0, -0.4, 2.6)]),
    divMat
  ));

  const rand = seededRandom(606);
  const cliffAgents = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), mat);
    grpoGroup.add(orb);
    cliffAgents.push({ orb, mat, seed: i * 1.9 + 0.7 });
  }

  const rollouts = [];
  for (let r = 0; r < 8; r++) {
    const angle = (r / 8) * Math.PI * 2 + 0.25;
    const startR = 2.0 + (rand() - 0.5) * 0.3;
    const pts = [];
    for (let s = 0; s < 48; s++) {
      const u = s / 47;
      const rad = startR * (1 - easeOutCubic(u));
      const spiral = angle + u * 1.1;
      const lx = Math.cos(spiral) * rad;
      const lz = Math.sin(spiral) * rad;
      const pSq = (lx * 0.85) ** 2 + (lz * 0.85) ** 2;
      const ly = 1.65 * Math.exp(-pSq * 0.65) - 0.25 + Math.sin(u * Math.PI) * 0.14;
      pts.push(new THREE.Vector3(2.9 + lx, ly, lz));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const isTop = r % 2 === 0;
    const mat = new THREE.MeshBasicMaterial({
      color: isTop ? 0x22c55e : 0x38bdf8,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    grpoGroup.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 44, 0.026, 6, false), mat));
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 12, 12),
      new THREE.MeshBasicMaterial({ color: isTop ? 0x86efac : 0x7dd3fc, transparent: true, opacity: 0 })
    );
    grpoGroup.add(orb);
    rollouts.push({ curve, mat, orb, delay: r * 0.05 });
  }

  const rewardSprites = [
    { txt: '+1', col: '#22c55e', x: 2.2, z: 0.7, phase: 0.0 },
    { txt: '+1', col: '#22c55e', x: 3.5, z: -0.5, phase: 0.25 },
    { txt: '+1', col: '#38bdf8', x: 2.9, z: 0.2, phase: 0.5 },
    { txt: '-1', col: '#ff4d3d', x: -2.4, z: 0.4, phase: 0.15 },
    { txt: '-1', col: '#ff4d3d', x: -3.3, z: -0.6, phase: 0.6 },
  ].map((d) => {
    const { sp, mat } = makeLabelSprite(d.txt, '', d.col);
    sp.scale.set(0.85, 0.38, 1);
    grpoGroup.add(sp);
    return { sp, mat, ...d };
  });

  const peakOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 })
  );
  peakOrb.position.set(2.9, 1.42, 0);
  grpoGroup.add(peakOrb);
  group.add(grpoGroup);

  // Ch 09 (113.0-121.0s): Table 11 Reward Ablations
  const ablGroup = new THREE.Group();
  const ablPoints = [];
  const ptGeo = new THREE.SphereGeometry(0.095, 12, 12);
  for (let i = 0; i < 20; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
    const m = new THREE.Mesh(ptGeo, mat);
    ablGroup.add(m);
    const ang = (i / 20) * Math.PI * 2;
    ablPoints.push({
      m,
      mat,
      scatter: new THREE.Vector3((rand() - 0.5) * 6.4, (rand() - 0.5) * 3.0 + 0.8, (rand() - 0.5) * 2.2),
      clump: new THREE.Vector3(-1.4 + (rand() - 0.5) * 0.55, 0.7 + (rand() - 0.5) * 0.55, (rand() - 0.5) * 0.4),
      balanced: new THREE.Vector3(Math.cos(ang) * 1.9, 0.85 + Math.sin(ang) * 1.05, 0),
    });
  }

  const offBars = [
    { x: -2.2, h: 1.5, val: '60.5', lbl: 'w/o Point', col: 0x64748b, hex: '#94a3b8' },
    { x: 0.0, h: 2.0, val: '61.2', lbl: 'w/o Box', col: 0x38bdf8, hex: '#38bdf8' },
    { x: 2.2, h: 2.85, val: '62.8', lbl: 'Full Offset', col: 0x22c55e, hex: '#22c55e' },
  ].map((b) => {
    const mat = new THREE.MeshBasicMaterial({ color: b.col, transparent: true, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.15, b.h, 0.75), mat);
    const { sp, mat: lMat } = makeLabelSprite(b.val, b.lbl, b.hex);
    ablGroup.add(mesh, sp);
    return { b, mesh, mat, sp, lMat };
  });
  group.add(ablGroup);

  // Ch 10 (121.0-131.0s): 3D SOTA Benchmarks
  const benchGroup = new THREE.Group();
  const resBars = [
    { x: -3.0, h: 1.45, val: '64.2', lbl: 'LISA', col: 0x475569, hex: '#94a3b8' },
    { x: -1.0, h: 1.75, val: '65.7', lbl: 'Qwen2.5-VL', col: 0x64748b, hex: '#cbd5e1' },
    { x: 1.0, h: 2.45, val: '70.7', lbl: 'VisionReasoner', col: 0x38bdf8, hex: '#38bdf8' },
    { x: 3.0, h: 3.25, val: '72.7', lbl: 'GETok-R1', col: 0xff6a1a, hex: '#ff6a1a' },
  ].map((b) => {
    const mat = new THREE.MeshBasicMaterial({ color: b.col, transparent: true, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.1, b.h, 0.8), mat);
    const { sp, mat: lMat } = makeLabelSprite(b.val, b.lbl, b.hex);
    benchGroup.add(mesh, sp);
    return { b, mesh, mat, sp, lMat };
  });

  const acc8Bars = [
    { x: -2.4, h: 1.55, val: '69.3', lbl: 'Qwen2.5-VL', col: 0x64748b, hex: '#94a3b8' },
    { x: 0.0, h: 2.35, val: '72.6', lbl: 'GETok-SFT', col: 0x38bdf8, hex: '#38bdf8' },
    { x: 2.4, h: 3.25, val: '74.4', lbl: 'GETok-R1', col: 0x22c55e, hex: '#22c55e' },
  ].map((b) => {
    const mat = new THREE.MeshBasicMaterial({ color: b.col, transparent: true, opacity: 0 });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.25, b.h, 0.85), mat);
    const { sp, mat: lMat } = makeLabelSprite(b.val, b.lbl, b.hex);
    benchGroup.add(mesh, sp);
    return { b, mesh, mat, sp, lMat };
  });
  group.add(benchGroup);

  function update(t) {
    const env = timeEnvelope(t, 95.6, 96.4, 130.4, 131.4);
    group.visible = env > 0.002;
    if (!group.visible) return { bloomBoost: 0 };

    // Ch 08 (96.0-113.0s)
    const grpoEnv = timeEnvelope(t, 95.8, 96.6, 112.4, 113.4);
    grpoGroup.visible = grpoEnv > 0.005;
    let bloomBoost = 0;
    if (grpoGroup.visible) {
      const reveal = easeOutCubic(timeProgress(t, 96.0, 99.0));
      leftMat.uniforms.uTime.value = t;
      leftMat.uniforms.uReveal.value = reveal;
      leftMat.uniforms.uOpacity.value = grpoEnv;
      rightMat.uniforms.uTime.value = t;
      rightMat.uniforms.uReveal.value = reveal;
      rightMat.uniforms.uOpacity.value = grpoEnv;
      divMat.opacity = grpoEnv * 0.72;

      const simP = timeProgress(t, 96.5, 112.5);
      cliffAgents.forEach(({ orb, mat, seed }) => {
        orb.visible = simP > 0.01;
        mat.opacity = grpoEnv * Math.min(1, simP * 3);
        const step = Math.floor(t * 2.5 + seed);
        const fall = (t * 2.5 + seed) % 1;
        orb.position.set(-2.9 + Math.sin(step * 4.3 + seed) * 1.45, 0.65 - fall * fall * 1.15, Math.cos(step * 3.1 + seed) * 1.45);
      });

      const rolloutP = timeProgress(t, 103.5, 109.5);
      rollouts.forEach(({ curve, mat, orb, delay }) => {
        const u = Math.max(0, Math.min(1, (rolloutP - delay) / (1 - delay)));
        mat.opacity = grpoEnv * Math.min(1, u * 1.6) * 0.8;
        orb.visible = u > 0.01;
        if (orb.visible) {
          orb.position.copy(curve.getPointAt(easeOutCubic(u)));
          orb.material.opacity = grpoEnv;
        }
      });

      const rRainEnv = timeEnvelope(t, 107.2, 108.0, 112.2, 113.2);
      rewardSprites.forEach(({ sp, mat, x, z, phase }) => {
        sp.visible = rRainEnv > 0.01;
        if (!sp.visible) return;
        const cyc = (t * 0.5 + phase) % 1;
        sp.position.set(x, 0.8 + cyc * 1.45, z);
        mat.opacity = rRainEnv * Math.sin(cyc * Math.PI);
      });

      const peakGlow = easeOutCubic(timeProgress(t, 107.6, 110.5));
      peakOrb.material.opacity = grpoEnv * peakGlow;
      peakOrb.scale.setScalar(0.85 + peakGlow * 0.55);
      bloomBoost = peakGlow * grpoEnv * 0.22;
    }

    // Ch 09 (113.0-121.0s)
    const ablEnv = timeEnvelope(t, 112.8, 113.4, 120.5, 121.3);
    ablGroup.visible = ablEnv > 0.005;
    if (ablGroup.visible) {
      const p1Env = timeEnvelope(t, 113.0, 113.5, 117.0, 117.7);
      const toClump = easeOutCubic(timeProgress(t, 114.2, 115.2));
      const toBal = easeOutCubic(timeProgress(t, 115.8, 117.0));
      const cRed = new THREE.Color(0xff4d3d);
      const cOrg = new THREE.Color(0xff6a1a);
      const cGrn = new THREE.Color(0x22c55e);
      ablPoints.forEach(({ m, mat, scatter, clump, balanced }) => {
        m.visible = p1Env > 0.01;
        if (!m.visible) return;
        m.position.copy(scatter.clone().lerp(clump, toClump).lerp(balanced, toBal));
        mat.color.copy(cRed).lerp(cOrg, toClump).lerp(cGrn, toBal);
        mat.opacity = p1Env * 0.92;
      });

      const p2Env = timeEnvelope(t, 117.3, 117.8, 120.5, 121.2);
      offBars.forEach(({ b, mesh, mat, sp, lMat }, i) => {
        const rise = easeOutCubic(timeProgress(t, 117.5 + i * 0.45, 118.6 + i * 0.45));
        mesh.visible = p2Env > 0.01;
        sp.visible = mesh.visible;
        if (!mesh.visible) return;
        const curH = Math.max(0.05, b.h * rise);
        mesh.scale.set(1, curH / b.h, 1);
        mesh.position.set(b.x, curH * 0.5 - 0.5, 0);
        mat.opacity = p2Env * 0.88;
        sp.position.set(b.x, curH - 0.05, 0);
        lMat.opacity = p2Env * rise;
      });
    }

    // Ch 10 (121.0-131.0s)
    const benchEnv = timeEnvelope(t, 120.8, 121.4, 130.5, 131.3);
    benchGroup.visible = benchEnv > 0.005;
    if (benchGroup.visible) {
      const resEnv = timeEnvelope(t, 121.0, 121.5, 126.0, 126.7);
      resBars.forEach(({ b, mesh, mat, sp, lMat }, i) => {
        const rise = easeOutCubic(timeProgress(t, 121.2 + i * 0.4, 122.4 + i * 0.4));
        mesh.visible = resEnv > 0.01;
        sp.visible = mesh.visible;
        if (!mesh.visible) return;
        const curH = Math.max(0.05, b.h * rise);
        mesh.scale.set(1, curH / b.h, 1);
        mesh.position.set(b.x, curH * 0.5 - 0.5, 0);
        mat.opacity = resEnv * 0.9;
        sp.position.set(b.x, curH + 0.05, 0);
        lMat.opacity = resEnv * rise;
      });

      const accEnv = timeEnvelope(t, 126.3, 126.8, 130.5, 131.2);
      acc8Bars.forEach(({ b, mesh, mat, sp, lMat }, i) => {
        const rise = easeOutCubic(timeProgress(t, 126.5 + i * 0.5, 127.8 + i * 0.5));
        mesh.visible = accEnv > 0.01;
        sp.visible = mesh.visible;
        if (!mesh.visible) return;
        const curH = Math.max(0.05, b.h * rise);
        mesh.scale.set(1, curH / b.h, 1);
        mesh.position.set(b.x, curH * 0.5 - 0.5, 0);
        mat.opacity = accEnv * 0.92;
        sp.position.set(b.x, curH + 0.05, 0);
        lMat.opacity = accEnv * rise;
      });
    }

    const projectedAnchors = [];
    if (grpoEnv > 0.05) {
      projectedAnchors.push(
        { id: 'grpo-1d', pos: new THREE.Vector3(-2.9, 1.55, 0), textZh: '1D 文本 · 奖励悬崖断层', textEn: '1D TEXT · JAGGED CLIFFS', opacity: grpoEnv },
        { id: 'grpo-2d', pos: new THREE.Vector3(2.9, 1.95, 0), textZh: '2D GETok · 平滑奖励盆地', textEn: '2D GETOK · SMOOTH BASIN', opacity: grpoEnv }
      );
    }

    return { bloomBoost, projectedAnchors };
  }

  return { group, update };
}
