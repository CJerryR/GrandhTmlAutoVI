import * as THREE from 'three';
import { timeEnvelope, timeProgress, easeOutCubic, lerp, smoothstep } from '../math.js';

/**
 * Ch 11: Real-World Autonomous Driving Omni-Grounding (131.0s - 143.0s)
 */
export function createAct07Driving(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const roadGrid = new THREE.GridHelper(28, 32, 0x263144, 0x151c28);
  roadGrid.position.set(0, -0.45, -4.5);
  roadGrid.material.transparent = true;
  roadGrid.material.opacity = 0;
  group.add(roadGrid);

  const scanMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const scanBar = new THREE.Mesh(new THREE.PlaneGeometry(14, 0.22), scanMat);
  scanBar.rotation.x = -Math.PI / 2;
  group.add(scanBar);

  const basePts = [];
  for (let i = 0; i <= 20; i++) {
    const u = i / 20;
    basePts.push(new THREE.Vector3(Math.sin(u * Math.PI * 1.15) * 1.2 + Math.sin(i * 4.7) * 0.42, -0.36, 5.5 - u * 19.5));
  }
  const baseLineMat = new THREE.LineBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0 });
  group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(basePts), baseLineMat));

  const laneObjects = [
    { offsetX: -2.4, col: 0x38bdf8 },
    { offsetX: 0.0, col: 0xff6a1a },
    { offsetX: 2.4, col: 0x38bdf8 },
  ].map(({ offsetX, col }) => {
    const pts = [];
    for (let i = 0; i <= 24; i++) {
      const u = i / 24;
      pts.push(new THREE.Vector3(Math.sin(u * Math.PI * 1.15) * 1.65 + offsetX, -0.38, 5.5 - u * 19.5));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 64, 0.048, 8, false),
      new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    group.add(tube);
    const nodes = [];
    const geo = new THREE.SphereGeometry(0.085, 12, 12);
    for (let k = 0; k <= 8; k++) {
      const nMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
      const nMesh = new THREE.Mesh(geo, nMat);
      nMesh.position.copy(curve.getPointAt(k / 8)).add(new THREE.Vector3(0, 0.04, 0));
      group.add(nMesh);
      nodes.push({ nMesh, nMat, u: k / 8 });
    }
    return { tube, nodes };
  });

  const obstacles = [
    { pos: [1.55, 0.35, -1.8], size: [1.55, 1.4, 2.6], col: 0x22c55e },
    { pos: [-1.45, 0.22, -6.0], size: [1.25, 1.15, 1.9], col: 0x22c55e },
  ].map((cfg) => {
    const mat = new THREE.LineBasicMaterial({ color: cfg.col, transparent: true, opacity: 0 });
    const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(...cfg.size)), mat);
    box.position.set(...cfg.pos);
    const fillMat = new THREE.MeshBasicMaterial({ color: cfg.col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
    const fill = new THREE.Mesh(new THREE.BoxGeometry(...cfg.size), fillMat);
    fill.position.set(...cfg.pos);
    group.add(box, fill);
    return { mat, fillMat, anchorPos: new THREE.Vector3(cfg.pos[0], cfg.pos[1] + cfg.size[1] * 0.68, cfg.pos[2]) };
  });

  const poleMat = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.5, 8), poleMat);
  pole.position.set(3.45, 0.85, -3.5);
  const signPlateMat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const signPlate = new THREE.Mesh(new THREE.CircleGeometry(0.36, 8), signPlateMat);
  signPlate.position.set(3.45, 2.25, -3.5);
  const signHaloMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const signHalo = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.56, 24), signHaloMat);
  signHalo.position.set(3.45, 2.25, -3.48);
  const coneMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 20, 1, true), coneMat);
  cone.position.set(3.45, 1.05, -3.5);
  group.add(pole, signPlate, signHalo, cone);

  const projectedAnchors = [
    { id: 'lane', pos: new THREE.Vector3(-0.3, -0.1, -0.8), textZh: '弯道折线 · F1 0.58 (+18% Recall)', textEn: 'LANE POLYLINE · F1 0.58 (+18% Recall)' },
    { id: 'obs', pos: obstacles[0].anchorPos.clone(), textZh: '静态障碍物 · 分类 89.64%', textEn: 'STATIC OBSTACLE · CLS 89.64%' },
    { id: 'sign', pos: new THREE.Vector3(3.45, 2.8, -3.5), textZh: '交通标志 · 颜色 83.67% (+12.2%)', textEn: 'TRAFFIC SIGN · COLOR 83.67% (+12.2%)' },
  ];

  function update(t) {
    const env = timeEnvelope(t, 130.6, 131.4, 142.4, 143.3);
    group.visible = env > 0.002;
    if (!group.visible) return { projectedAnchors: [] };

    roadGrid.material.opacity = env * 0.44;
    const scanP = timeProgress(t, 134.8, 139.0);
    scanBar.visible = scanP > 0.01 && scanP < 0.99;
    scanBar.position.set(0, -0.35, lerp(5.5, -14.5, scanP));
    scanMat.opacity = env * Math.sin(scanP * Math.PI) * 0.85;
    baseLineMat.opacity = env * (1 - smoothstep(0.15, 0.7, scanP)) * 0.6;

    const laneP = easeOutCubic(timeProgress(t, 131.4, 138.2));
    laneObjects.forEach(({ tube, nodes }) => {
      tube.material.opacity = env * laneP * 0.88;
      nodes.forEach(({ nMesh, nMat, u }) => {
        const show = laneP >= u ? 1 : 0;
        nMesh.visible = show > 0;
        nMat.opacity = env * show * 0.95;
      });
    });

    const obsP = easeOutCubic(timeProgress(t, 138.8, 140.8));
    obstacles.forEach(({ mat, fillMat }) => {
      mat.opacity = env * obsP * 0.94;
      fillMat.opacity = env * obsP * 0.16;
    });

    const signP = easeOutCubic(timeProgress(t, 139.4, 141.4));
    poleMat.opacity = env * signP * 0.72;
    signPlateMat.opacity = env * signP * 0.95;
    signHaloMat.opacity = env * signP * (0.65 + 0.35 * Math.sin(t * 6.0));
    signHalo.scale.setScalar(1.0 + 0.12 * Math.sin(t * 5.0));
    coneMat.opacity = env * signP * 0.16;

    return {
      projectedAnchors: env > 0.25 ? projectedAnchors.map((a) => ({ ...a, opacity: env * obsP })) : [],
    };
  }

  return { group, update };
}
