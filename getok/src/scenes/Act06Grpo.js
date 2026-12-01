import * as THREE from 'three';
import {
  timeEnvelope,
  timeProgress,
  easeOutCubic,
  seededRandom,
} from '../math.js';
import { LANDSCAPE_VERT, LANDSCAPE_FRAG } from '../shaders/landscapeShaders.js';

function makeRewardSprite(label, colorStr) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 64;
  const ctx = c.getContext('2d');
  ctx.font = 'bold 40px JetBrains Mono, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colorStr;
  ctx.fillText(label, 64, 34);
  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(0.65, 0.32, 1);
  return { sp, mat };
}

/**
 * Act 06: Geometry-Aware Self-Improving GRPO (146s - 176s)
 * Left terrain: jagged 1D crimson cliffs with 4 erratic bouncing/falling red agents.
 * Right terrain: smooth 2D GETok convex basin with 8 plasma rollout ribbons (G=8)
 * + floating +1 / -1 ternary reward sprites converging on RES 72.7 (+4.5%).
 */
export function createAct06Grpo(scene) {
  const group = new THREE.Group();
  scene.add(group);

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
  group.add(leftMesh);

  const rightMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSide: { value: 1.0 }, uReveal: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: LANDSCAPE_VERT,
    fragmentShader: LANDSCAPE_FRAG,
    transparent: true,
    side: THREE.DoubleSide,
  });
  const rightMesh = new THREE.Mesh(terrainGeo, rightMat);
  rightMesh.position.set(2.9, -0.35, 0);
  group.add(rightMesh);

  const divMat = new THREE.LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  group.add(new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, -0.4, -2.6), new THREE.Vector3(0, -0.4, 2.6)]),
    divMat
  ));

  // 4 erratic red agents bouncing & falling off the left 1D cliff
  const rand = seededRandom(606);
  const cliffAgents = [];
  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 12), mat);
    group.add(orb);
    cliffAgents.push({ orb, mat, seed: i * 1.9 + 0.7 });
  }

  // G = 8 smooth plasma rollout ribbons spiraling up the right 2D basin
  const rollouts = [];
  for (let r = 0; r < 8; r++) {
    const angle = (r / 8) * Math.PI * 2 + 0.25;
    const startR = 2.0 + (rand() - 0.5) * 0.3;
    const pts = [];
    for (let s = 0; s < 52; s++) {
      const u = s / 51;
      const rad = startR * (1 - easeOutCubic(u));
      const spiral = angle + u * 1.15;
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
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.026, 6, false), mat);
    group.add(mesh);

    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 12, 12),
      new THREE.MeshBasicMaterial({ color: isTop ? 0x86efac : 0x7dd3fc, transparent: true, opacity: 0 })
    );
    group.add(orb);
    rollouts.push({ curve, mesh, mat, orb, delay: r * 0.055 });
  }

  // Floating +1 / -1 ternary reward sprites (Beat 6.3: 164-173s)
  const rewardSprites = [];
  const spriteDefs = [
    { txt: '+1', col: '#22c55e', x: 2.2, z: 0.7, phase: 0.0 },
    { txt: '+1', col: '#22c55e', x: 3.5, z: -0.5, phase: 0.2 },
    { txt: '+1', col: '#38bdf8', x: 2.9, z: 0.2, phase: 0.45 },
    { txt: '-1', col: '#ff4d3d', x: -2.4, z: 0.4, phase: 0.15 },
    { txt: '-1', col: '#ff4d3d', x: -3.3, z: -0.6, phase: 0.55 },
  ];
  spriteDefs.forEach((d) => {
    const { sp, mat } = makeRewardSprite(d.txt, d.col);
    group.add(sp);
    rewardSprites.push({ sp, mat, ...d });
  });

  // Peak emerald beacon
  const peakOrb = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 18, 18),
    new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 })
  );
  peakOrb.position.set(2.9, 1.42, 0);
  group.add(peakOrb);

  function update(t) {
    const env = timeEnvelope(t, 145.6, 147.8, 174.5, 176.8);
    group.visible = env > 0.002;
    if (!group.visible) return { bloomBoost: 0 };

    const reveal = easeOutCubic(timeProgress(t, 146.2, 152.5));
    leftMat.uniforms.uTime.value = t;
    leftMat.uniforms.uReveal.value = reveal;
    leftMat.uniforms.uOpacity.value = env;

    rightMat.uniforms.uTime.value = t;
    rightMat.uniforms.uReveal.value = reveal;
    rightMat.uniforms.uOpacity.value = env;
    divMat.opacity = env * 0.72;

    // Left 1D jagged cliff: erratic jumping & falling agents
    const simP = timeProgress(t, 154.0, 173.0);
    cliffAgents.forEach(({ orb, mat, seed }) => {
      orb.visible = simP > 0.01;
      mat.opacity = env * Math.min(1, simP * 3);
      const step = Math.floor(t * 2.2 + seed);
      const x = -2.9 + Math.sin(step * 4.3 + seed) * 1.45;
      const z = Math.cos(step * 3.1 + seed) * 1.45;
      const fall = (t * 2.2 + seed) % 1;
      const y = 0.65 - fall * fall * 1.15;
      orb.position.set(x, y, z);
    });

    // Right 2D smooth hill: G=8 plasma rollouts converging
    const rolloutP = timeProgress(t, 154.2, 169.5);
    rollouts.forEach(({ curve, mat, orb, delay }) => {
      const u = Math.max(0, Math.min(1, (rolloutP - delay) / (1 - delay)));
      mat.opacity = env * Math.min(1, u * 1.5) * 0.78;
      orb.visible = u > 0.01 && env > 0.01;
      if (orb.visible) {
        orb.position.copy(curve.getPointAt(easeOutCubic(u)));
        orb.material.opacity = env;
      }
    });

    // Floating +1 / -1 reward rain (164 - 173s)
    const rRainEnv = timeEnvelope(t, 163.5, 165.0, 172.0, 174.0);
    rewardSprites.forEach(({ sp, mat, x, z, phase }) => {
      sp.visible = rRainEnv > 0.01;
      if (!sp.visible) return;
      const cyc = ((t * 0.35 + phase) % 1);
      sp.position.set(x, 0.8 + cyc * 1.45, z);
      mat.opacity = rRainEnv * Math.sin(cyc * Math.PI);
    });

    const peakGlow = easeOutCubic(timeProgress(t, 165.5, 171.0));
    peakOrb.material.opacity = env * peakGlow;
    peakOrb.scale.setScalar(0.85 + peakGlow * 0.55 + 0.12 * Math.sin(t * 5.0));

    return { bloomBoost: peakGlow * env * 0.25 };
  }

  return { group, update };
}
