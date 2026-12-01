import * as THREE from 'three';
import {
  timeEnvelope,
  timeProgress,
  easeOutCubic,
  easeOutExpo,
  seededRandom,
} from '../math.js';
import { createBicycleGroup } from '../geometry/bicycleModel.js';

/**
 * Ch 01: 1D Text Coordinate Collapse (0.0s - 13.5s)
 * - 0.0-3.5s (FAST) : 3D Bicycle + Lamp + Pedestrian on 840x840 optical board
 * - 3.5-7.5s (BUILD): 36-token brittle boxes materialize & tremble as 0.98^k drops to 48.3%
 * - 7.5-13.5s (HOLD): Digit "1"->"7" flips red at 7.6s, slinging hero box +600px under Dutch Tilt!
 */
export function createAct01Collapse(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const boardMat = new THREE.LineBasicMaterial({ color: 0x3b485e, transparent: true, opacity: 0 });
  group.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(8.2, 5.0, 0.04)), boardMat));

  const glassMat = new THREE.MeshBasicMaterial({ color: 0x0d1320, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 5.0), glassMat);
  glass.position.z = -0.04;
  group.add(glass);

  const bike = createBicycleGroup(0x22c55e, 1.05);
  bike.group.position.set(-0.9, -0.1, 0.06);
  group.add(bike.group);

  const extraMat = new THREE.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  group.add(new THREE.LineSegments(
    new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(2.3, -1.2, 0.05), new THREE.Vector3(2.3, 1.35, 0.05),
      new THREE.Vector3(2.3, 1.35, 0.05), new THREE.Vector3(1.85, 1.35, 0.05),
      new THREE.Vector3(1.3, -1.15, 0.05), new THREE.Vector3(1.45, -0.55, 0.05),
      new THREE.Vector3(1.6, -1.15, 0.05), new THREE.Vector3(1.45, -0.55, 0.05),
      new THREE.Vector3(1.45, -0.55, 0.05), new THREE.Vector3(1.45, 0.05, 0.05),
      new THREE.Vector3(1.18, -0.25, 0.05), new THREE.Vector3(1.72, -0.25, 0.05),
    ]),
    extraMat
  ));

  const gtMat = new THREE.LineBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 });
  const gtBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(3.4, 2.05, 0.05)), gtMat);
  gtBox.position.set(-0.9, -0.05, 0.08);
  group.add(gtBox);

  const predBoxes = [
    { w: 3.45, h: 2.1, x: -0.9, y: -0.05, col: 0xff4d3d, isHero: true },
    { w: 0.9, h: 1.5, x: 1.45, y: -0.45, col: 0xff6a1a, isHero: false },
    { w: 0.85, h: 2.7, x: 2.1, y: 0.1, col: 0xf43f5e, isHero: false },
  ].map((cfg) => {
    const mat = new THREE.LineBasicMaterial({ color: cfg.col, transparent: true, opacity: 0 });
    const mesh = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(cfg.w, cfg.h, 0.08)), mat);
    mesh.position.set(cfg.x, cfg.y, 0.14);
    group.add(mesh);
    return { cfg, mesh, mat };
  });

  const rulerGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-0.9, 1.18, 0.18),
    new THREE.Vector3(-0.9, 1.18, 0.18),
  ]);
  const rulerMat = new THREE.LineBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
  group.add(new THREE.Line(rulerGeo, rulerMat));

  const rand = seededRandom(101);
  const shardCount = 140;
  const sBase = new Float32Array(shardCount * 3);
  const sVel = new Float32Array(shardCount * 3);
  for (let i = 0; i < shardCount; i++) {
    sBase[i * 3] = (rand() - 0.5) * 8.0;
    sBase[i * 3 + 1] = (rand() - 0.5) * 4.8;
    sBase[i * 3 + 2] = (rand() - 0.5) * 1.2;
    sVel[i * 3] = (rand() - 0.5) * 3.4;
    sVel[i * 3 + 1] = (rand() - 0.5) * 2.2;
    sVel[i * 3 + 2] = (rand() - 0.5) * 1.6;
  }
  const shardGeo = new THREE.BufferGeometry();
  shardGeo.setAttribute('position', new THREE.BufferAttribute(sBase.slice(), 3));
  const shardMat = new THREE.PointsMaterial({
    color: 0xff5544,
    size: 0.085,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(shardGeo, shardMat));

  function update(t) {
    const env = timeEnvelope(t, 0.0, 0.7, 13.0, 13.8);
    group.visible = env > 0.002;
    if (!group.visible) return { glitch: 0 };

    const boardIn = easeOutCubic(timeProgress(t, 0.0, 1.4));
    const chainP = timeProgress(t, 3.5, 7.4);
    const flipP = easeOutExpo(timeProgress(t, 7.6, 9.0));
    const outP = timeProgress(t, 12.6, 13.6);

    boardMat.opacity = env * boardIn * 0.55;
    glassMat.opacity = env * boardIn * 0.35;
    bike.setOpacity(env * boardIn);
    extraMat.opacity = env * boardIn * 0.52 * (1 - outP);
    gtMat.opacity = env * easeOutCubic(timeProgress(t, 1.0, 2.2)) * 0.48;

    let heroX = -0.9;
    predBoxes.forEach(({ cfg, mesh, mat }, idx) => {
      const boxIn = easeOutCubic(timeProgress(t, 3.5 + idx * 0.9, 4.3 + idx * 0.9));
      mat.opacity = env * boxIn * 0.94;
      if (cfg.isHero) {
        const tremble = chainP > 0.45 && t < 7.6 ? Math.sin(t * 34.0) * 0.08 * chainP : 0;
        heroX = cfg.x + flipP * 3.15 + tremble;
        mesh.position.set(heroX, cfg.y + flipP * 0.55, 0.14);
        mesh.rotation.z = flipP * 0.13;
      } else {
        const jitter = flipP * Math.sin(t * 16.0 + idx * 4.0) * 0.25;
        mesh.position.set(cfg.x + jitter, cfg.y - flipP * 0.35, 0.14);
      }
    });

    const rPos = rulerGeo.attributes.position;
    rPos.setXYZ(0, -0.9, 1.18, 0.18);
    rPos.setXYZ(1, heroX, 1.18 + flipP * 0.55, 0.18);
    rPos.needsUpdate = true;
    rulerMat.opacity = env * flipP;

    const posAttr = shardGeo.attributes.position;
    const burst = Math.max(flipP * 0.55, outP * 1.3);
    for (let i = 0; i < shardCount; i++) {
      posAttr.array[i * 3] = sBase[i * 3] + sVel[i * 3] * burst;
      posAttr.array[i * 3 + 1] = sBase[i * 3 + 1] + sVel[i * 3 + 1] * burst;
      posAttr.array[i * 3 + 2] = sBase[i * 3 + 2] + sVel[i * 3 + 2] * burst;
    }
    posAttr.needsUpdate = true;
    shardMat.opacity = env * (chainP * 0.35 + flipP * 0.65);

    const glitchSpike = Math.exp(-Math.pow((t - 7.75) * 2.1, 2)) * 0.95;
    return { glitch: glitchSpike * env };
  }

  return { group, update };
}
