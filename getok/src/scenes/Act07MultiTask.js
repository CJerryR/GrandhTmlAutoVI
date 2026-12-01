import * as THREE from 'three';
import { timeEnvelope, timeProgress, easeOutCubic, seededRandom } from '../math.js';
import { createBicycleGroup } from '../geometry/bicycleModel.js';

/**
 * Ch 07: Multi-Instance gRES, Bidirectional Referring Captioning, & Dense Pointing (85.0s - 96.0s)
 */
export function createAct07MultiTask(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const grid = new THREE.GridHelper(7.4, 32, 0x2c374c, 0x161d29);
  grid.position.y = -0.02;
  grid.material.transparent = true;
  grid.material.opacity = 0;
  group.add(grid);

  const multiBikes = [
    { pos: [-2.0, 0.08, 0.9], col: 0x22c55e, sc: 0.78 },
    { pos: [0.1, 0.08, -1.1], col: 0x38bdf8, sc: 0.78 },
    { pos: [2.1, 0.08, 0.7], col: 0xff6a1a, sc: 0.78 },
  ].map((cfg) => {
    const b = createBicycleGroup(cfg.col, cfg.sc);
    b.group.rotation.x = -Math.PI / 2;
    b.group.position.set(...cfg.pos);
    group.add(b.group);
    return { b, cfg };
  });

  const llmMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, wireframe: true });
  const llmPrism = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.55, 1.1), llmMat);
  llmPrism.position.set(0, 2.35, -0.4);
  group.add(llmPrism);

  const upwardArcs = [];
  for (let i = 0; i < 6; i++) {
    const start = new THREE.Vector3(-1.8 + i * 0.72, 0.08, i % 2 ? 0.6 : -0.6);
    const mid = new THREE.Vector3(start.x * 0.5, 1.45, start.z * 0.3);
    const end = new THREE.Vector3(-0.9 + i * 0.36, 2.1, -0.4);
    const curve = new THREE.QuadraticBezierCurve3(start, mid, end);
    const mat = new THREE.MeshBasicMaterial({
      color: i % 2 === 0 ? 0x38bdf8 : 0xff6a1a,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 0.024, 6, false), mat);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 })
    );
    group.add(tube, orb);
    upwardArcs.push({ curve, mat, orb, offset: i * 0.14 });
  }

  const rand = seededRandom(707);
  const denseDots = [];
  const dotGeo = new THREE.SphereGeometry(0.1, 14, 14);
  const ringGeo = new THREE.RingGeometry(0.14, 0.2, 24);
  ringGeo.rotateX(-Math.PI / 2);
  for (let i = 0; i < 18; i++) {
    const x = (rand() - 0.5) * 5.8;
    const z = (rand() - 0.5) * 5.0;
    const mat = new THREE.MeshBasicMaterial({ color: i % 3 === 0 ? 0xff6a1a : 0x22c55e, transparent: true, opacity: 0 });
    const dot = new THREE.Mesh(dotGeo, mat);
    dot.position.set(x, 0.12, z);
    const rMat = new THREE.MeshBasicMaterial({
      color: i % 3 === 0 ? 0xff6a1a : 0x22c55e,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, rMat);
    ring.position.set(x, 0.04, z);
    group.add(dot, ring);
    denseDots.push({ dot, mat, ring, rMat, delay: i * 0.11 });
  }

  function update(t) {
    const env = timeEnvelope(t, 84.6, 85.4, 95.4, 96.4);
    group.visible = env > 0.002;
    if (!group.visible) return { bloomBoost: 0 };

    grid.material.opacity = env * 0.45;

    const b1Env = timeEnvelope(t, 84.8, 85.5, 92.0, 92.8);
    multiBikes.forEach(({ b }, idx) => {
      const pop = easeOutCubic(timeProgress(t, 85.1 + idx * 0.6, 86.1 + idx * 0.6));
      b.setOpacity(b1Env * pop * 0.88);
    });

    const b2Env = timeEnvelope(t, 88.8, 89.4, 92.2, 92.9);
    llmPrism.visible = b2Env > 0.005;
    llmMat.opacity = b2Env * 0.82;
    llmPrism.rotation.y = Math.sin(t * 1.6) * 0.14;
    upwardArcs.forEach(({ curve, mat, orb, offset }) => {
      orb.visible = b2Env > 0.005;
      mat.opacity = b2Env * 0.72;
      if (orb.visible) {
        const u = ((t - 89.0) * 0.65 + offset) % 1;
        orb.position.copy(curve.getPointAt(Math.max(0, u)));
        orb.material.opacity = b2Env;
      }
    });

    const b3Env = timeEnvelope(t, 92.3, 92.8, 95.5, 96.3);
    denseDots.forEach(({ dot, mat, ring, rMat, delay }) => {
      const pop = easeOutCubic(timeProgress(t, 92.5 + delay, 93.1 + delay));
      dot.visible = b3Env * pop > 0.01;
      ring.visible = dot.visible;
      if (!dot.visible) return;
      mat.opacity = b3Env * pop * 0.95;
      rMat.opacity = b3Env * pop * 0.65;
      ring.scale.setScalar(1.0 + 0.25 * Math.sin(t * 6.0 + delay));
    });

    return { bloomBoost: b3Env * 0.12 };
  }

  return { group, update };
}
