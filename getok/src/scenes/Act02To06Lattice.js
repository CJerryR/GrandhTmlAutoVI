import * as THREE from 'three';
import {
  clamp,
  lerp,
  smoothstep,
  easeOutCubic,
  easeOutExpo,
  timeEnvelope,
  timeProgress,
  seededRandom,
} from '../math.js';
import { createBicycleGroup } from '../geometry/bicycleModel.js';
import {
  LATTICE_NODE_VERT,
  LATTICE_NODE_FRAG,
  MORPHOLOGY_FIELD_VERT,
  MORPHOLOGY_FIELD_FRAG,
} from '../shaders/latticeShaders.js';
import {
  OFFSET_LASER_VERT,
  OFFSET_LASER_FRAG,
  ANNIHILATE_PARTICLE_VERT,
  ANNIHILATE_PARTICLE_FRAG,
} from '../shaders/offsetShaders.js';

const GRID_N = 32;
const TOTAL_NODES = GRID_N * GRID_N;
const BOARD_SIZE = 7.4;

function gridToWorld(i, j) {
  const u = (i + 0.5) / GRID_N - 0.5;
  const v = (j + 0.5) / GRID_N - 0.5;
  return new THREE.Vector3(u * BOARD_SIZE, 0, v * BOARD_SIZE);
}

/**
 * Chapters 02 -> 06 (13.5s - 85.0s) — 100% locked to 160s 36-beat timeline:
 * - Ch 02 (13.5-25.0s): [13.5-17] 3 Paradigms -> [17-21.5] Vocab Rail Dock -> [21.5-25] 1,024 Lattice Shatter
 * - Ch 03 (25.0-38.0s): [25-29.5] Pad/Crop/Resize -> [29.5-34] Laser Attention Sweep -> [34-38] Red BBox Failure
 * - Ch 04 (38.0-51.0s): [38-42] SAM Lens + Strata -> [42-46.5] Magnetic IoU Sort -> [46.5-51] Greedy Drop (8.7 tok)
 * - Ch 05 (51.0-65.5s): [51-55] Macro Rim -> [55-59.5] 64² Tower Dolly Zoom -> [59.5-65.5] Morphology E/D/B + 8 Rubies
 * - Ch 06 (65.5-85.0s): [65.5-69.5] 10 Runes -> [69.5-74] Inside Lock + 3×3 Laser -> [74-78] <DELETE> Burst -> [78-85] Zipper Snap & 4,096 vs 1,034
 */
export function createAct02To06Lattice(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // Ch 02 Beat 1 (13.5-17.0s): 3 Paradigms Side-by-Side
  const paradigmsGroup = new THREE.Group();
  const txtPts = [];
  for (let i = 0; i < 24; i++) {
    const u = i / 23;
    txtPts.push(new THREE.Vector3(-3.4 + (u - 0.5) * 1.9, 0.6 + Math.sin(u * 14) * 0.55, Math.cos(u * 9) * 0.4));
  }
  const txtMat = new THREE.LineBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
  paradigmsGroup.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(txtPts), txtMat));
  const binMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  for (let b = 0; b < 9; b++) {
    const tick = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.25 + (b % 3) * 0.14, 0.14), binMat);
    tick.position.set(-0.9 + b * 0.22, 0.55, 0);
    paradigmsGroup.add(tick);
  }
  const pGrid = new THREE.GridHelper(2.1, 8, 0x38bdf8, 0x1e40af);
  pGrid.position.set(3.2, 0.55, 0);
  pGrid.rotation.x = Math.PI * 0.35;
  pGrid.material.transparent = true;
  pGrid.material.opacity = 0;
  paradigmsGroup.add(pGrid);
  group.add(paradigmsGroup);

  // Ch 02 Beat 2 (17.0-21.5s): 3D Transformer Stack + Vocab Rail Docking
  const vocabRig = new THREE.Group();
  const tfLayers = [];
  for (let l = 0; l < 4; l++) {
    const mat = new THREE.MeshBasicMaterial({ color: 0x334155, transparent: true, opacity: 0, wireframe: true });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 1.4), mat);
    slab.position.set(0, 1.55 + l * 0.34, -0.7);
    vocabRig.add(slab);
    tfLayers.push({ slab, mat });
  }
  const vLlmMat = new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0 });
  const vLlm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 0.8), vLlmMat);
  vLlm.position.set(-1.1, 0.55, 0.4);
  const vGridMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const vGrid = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.8), vGridMat);
  const vOffMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  const vOff = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.8), vOffMat);
  vocabRig.add(vLlm, vGrid, vOff);
  group.add(vocabRig);

  // Base 32x32 Lattice + Bicycle SDF Field
  const gridHelper = new THREE.GridHelper(BOARD_SIZE, GRID_N, 0x2c374c, 0x161d29);
  gridHelper.position.y = -0.02;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0;
  group.add(gridHelper);

  const morphMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uBandReveal: { value: 0 },
      uSweepAngle: { value: 1 },
      uTightness: { value: 0 },
      uHeatMode: { value: 0 },
      uScanX: { value: 0 },
    },
    vertexShader: MORPHOLOGY_FIELD_VERT,
    fragmentShader: MORPHOLOGY_FIELD_FRAG,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const morphPlane = new THREE.Mesh(new THREE.PlaneGeometry(BOARD_SIZE, BOARD_SIZE), morphMat);
  morphPlane.rotation.x = -Math.PI / 2;
  morphPlane.position.y = 0.015;
  group.add(morphPlane);

  const boardBike = createBicycleGroup(0x38bdf8, 1.48);
  boardBike.group.rotation.x = -Math.PI / 2;
  boardBike.group.position.set(0, 0.06, 0);
  group.add(boardBike.group);

  // Ch 03 Beat 1 (25.0-29.5s): Pad / Crop / Resize
  const padBarMat = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0, side: THREE.DoubleSide });
  const padLeft = new THREE.Mesh(new THREE.PlaneGeometry(1.4, BOARD_SIZE), padBarMat);
  padLeft.rotation.x = -Math.PI / 2;
  padLeft.position.set(-3.0, 0.09, 0);
  const padRight = new THREE.Mesh(new THREE.PlaneGeometry(1.4, BOARD_SIZE), padBarMat);
  padRight.rotation.x = -Math.PI / 2;
  padRight.position.set(3.0, 0.09, 0);
  group.add(padLeft, padRight);

  const cropBladeMat = new THREE.MeshBasicMaterial({
    color: 0xff4d3d,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const cropL = new THREE.Mesh(new THREE.PlaneGeometry(0.1, BOARD_SIZE), cropBladeMat);
  cropL.rotation.x = -Math.PI / 2;
  const cropR = new THREE.Mesh(new THREE.PlaneGeometry(0.1, BOARD_SIZE), cropBladeMat);
  cropR.rotation.x = -Math.PI / 2;
  group.add(cropL, cropR);

  const failBoxMat = new THREE.LineBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
  const failBox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(4.6, 0.14, 2.75)), failBoxMat);
  failBox.position.set(0, 0.12, 0.05);
  group.add(failBox);

  // 1,024 Instanced Optical Lattice Nodes
  const basePlane = new THREE.PlaneGeometry(0.18, 0.18);
  basePlane.rotateX(-Math.PI / 2);
  const colors = new Float32Array(TOTAL_NODES * 3);
  const scales = new Float32Array(TOTAL_NODES);
  const alphas = new Float32Array(TOTAL_NODES);
  const lifts = new Float32Array(TOTAL_NODES);

  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = basePlane.index;
  instGeo.attributes.position = basePlane.attributes.position;
  instGeo.attributes.uv = basePlane.attributes.uv;
  instGeo.setAttribute('aColor', new THREE.InstancedBufferAttribute(colors, 3));
  instGeo.setAttribute('aScale', new THREE.InstancedBufferAttribute(scales, 1));
  instGeo.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(alphas, 1));
  instGeo.setAttribute('aLift', new THREE.InstancedBufferAttribute(lifts, 1));

  const latticeMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uWave: { value: 0 } },
    vertexShader: LATTICE_NODE_VERT,
    fragmentShader: LATTICE_NODE_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const latticeMesh = new THREE.InstancedMesh(instGeo, latticeMat, TOTAL_NODES);
  const dummy = new THREE.Object3D();
  const nodeMeta = [];
  const rand = seededRandom(2512);
  for (let i = 0; i < GRID_N; i++) {
    for (let j = 0; j < GRID_N; j++) {
      const idx = i * GRID_N + j;
      const wp = gridToWorld(i, j);
      dummy.position.copy(wp);
      dummy.updateMatrix();
      latticeMesh.setMatrixAt(idx, dummy.matrix);
      nodeMeta.push({
        i,
        j,
        wp,
        startPos: new THREE.Vector3(1.4 + (rand() - 0.5) * 1.6, 0.7 + rand() * 0.8, 0.4 + (rand() - 0.5) * 0.9),
        delay: rand() * 0.42,
      });
    }
  }
  latticeMesh.instanceMatrix.needsUpdate = true;
  group.add(latticeMesh);

  // Ch 04 (38.0-51.0s): SAM Optical Lens + 8 Glass Strata
  const lensRingMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const lensRing = new THREE.Mesh(new THREE.RingGeometry(1.15, 1.32, 48), lensRingMat);
  lensRing.rotation.x = -Math.PI / 2;
  lensRing.position.y = 2.65;
  group.add(lensRing);

  const strataMeshes = [
    { x: -1.55, z: 0.45, r: 0.86, iou: 0.91, initSlot: 3, sortRank: 0, keep: true, col: 0x22c55e },
    { x: 1.55, z: 0.45, r: 0.86, iou: 0.88, initSlot: 6, sortRank: 1, keep: true, col: 0x22c55e },
    { x: -0.25, z: -0.15, r: 0.72, iou: 0.79, initSlot: 0, sortRank: 2, keep: true, col: 0x38bdf8 },
    { x: 0.85, z: -0.68, r: 0.55, iou: 0.72, initSlot: 5, sortRank: 3, keep: true, col: 0x38bdf8 },
    { x: -0.62, z: -0.78, r: 0.52, iou: 0.65, initSlot: 2, sortRank: 4, keep: true, col: 0xff6a1a },
    { x: 1.12, z: -0.98, r: 0.44, iou: 0.58, initSlot: 7, sortRank: 5, keep: true, col: 0x22c55e },
    { x: -1.42, z: 0.38, r: 0.78, iou: 0.44, initSlot: 1, sortRank: 6, keep: false, col: 0xff4d3d },
    { x: 1.38, z: 0.36, r: 0.75, iou: 0.39, initSlot: 4, sortRank: 7, keep: false, col: 0xff4d3d },
  ].map((st) => {
    const sGroup = new THREE.Group();
    const ringGeo = new THREE.RingGeometry(0.12, st.r, 32);
    ringGeo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: st.col,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    sGroup.add(new THREE.Mesh(ringGeo, mat));
    const barMat = new THREE.MeshBasicMaterial({ color: st.col, transparent: true, opacity: 0 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, st.iou * 1.1, 0.08), barMat);
    bar.position.set(st.r + 0.16, st.iou * 0.55, 0);
    sGroup.add(bar);
    const pilMat = new THREE.MeshBasicMaterial({
      color: st.col,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.0, 8), pilMat);
    group.add(pillar, sGroup);
    return { st, sGroup, mat, barMat, pillar, pilMat };
  });

  // Ch 05 (55.0-59.5s): 64x64 Bloat Tower + Orbiting Kernel K
  const bloatTowerMat = new THREE.LineBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
  const bloatTower = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(BOARD_SIZE * 0.96, 4.4, BOARD_SIZE * 0.96)),
    bloatTowerMat
  );
  bloatTower.position.y = 2.2;
  group.add(bloatTower);

  const kernelMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0, wireframe: true });
  const kernelBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.38), kernelMat);
  group.add(kernelBox);

  // Ch 05 & Ch 06 (61.5-85.0s): 8 Ruby Anchors -> 3x3 Probes -> Cyan Lasers -> <DELETE> Bursts
  const anchors = [
    { i: 9, j: 18, kind: 'inside', di: 0, dj: 0 },
    { i: 22, j: 18, kind: 'inside', di: 0, dj: 0 },
    { i: 15, j: 16, kind: 'inside', di: 0, dj: 0 },
    { i: 13, j: 12, kind: 'inside', di: 0, dj: 0 },
    { i: 25, j: 16, kind: 'ring', di: -1.7, dj: 0.9, tLaser: 70.0 },
    { i: 22, j: 8, kind: 'ring', di: -1.3, dj: 1.5, tLaser: 72.0 },
    { i: 26, j: 26, kind: 'delete', di: 0, dj: 0, delTime: 75.2 },
    { i: 6, j: 7, kind: 'delete', di: 0, dj: 0, delTime: 76.6 },
  ];

  const anchorMeshes = [];
  const laserMeshes = [];
  const probeRings = [];
  const bursts = [];
  const crystalGeo = new THREE.OctahedronGeometry(0.13, 0);
  const haloGeo = new THREE.RingGeometry(0.16, 0.24, 28);
  haloGeo.rotateX(-Math.PI / 2);

  anchors.forEach((a) => {
    const startW = gridToWorld(a.i, a.j);
    const endW = gridToWorld(a.i + a.di, a.j + a.dj);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
    const crystal = new THREE.Mesh(crystalGeo, mat);
    crystal.position.copy(startW);
    group.add(crystal);

    const haloMat = new THREE.MeshBasicMaterial({
      color: 0xff4d3d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const halo = new THREE.Mesh(haloGeo, haloMat);
    halo.position.set(startW.x, 0.04, startW.z);
    group.add(halo);
    anchorMeshes.push({ a, startW, endW, crystal, mat, halo, haloMat });

    if (a.kind === 'ring' || a.kind === 'delete') {
      const probeGroup = new THREE.Group();
      const step = BOARD_SIZE / GRID_N;
      const cellGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(step * 0.92, step * 0.92));
      cellGeo.rotateX(-Math.PI / 2);
      const probeMat = new THREE.LineBasicMaterial({ color: a.kind === 'ring' ? 0x38bdf8 : 0xf43f5e, transparent: true, opacity: 0 });
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const cell = new THREE.LineSegments(cellGeo, probeMat);
          cell.position.set(startW.x + ox * step, 0.06, startW.z + oz * step);
          probeGroup.add(cell);
        }
      }
      group.add(probeGroup);
      probeRings.push({ probeGroup, probeMat, kind: a.kind, tStart: a.kind === 'ring' ? a.tLaser - 0.7 : a.delTime - 1.1 });
    }

    if (a.kind === 'ring') {
      const dir = new THREE.Vector3().subVectors(endW, startW);
      const laserGeo = new THREE.PlaneGeometry(dir.length(), 0.16);
      laserGeo.rotateX(-Math.PI / 2);
      const laserMat = new THREE.ShaderMaterial({
        uniforms: { uProgress: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 }, uColor: { value: new THREE.Color(0x38bdf8) } },
        vertexShader: OFFSET_LASER_VERT,
        fragmentShader: OFFSET_LASER_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const laser = new THREE.Mesh(laserGeo, laserMat);
      laser.position.copy(startW).addScaledVector(dir, 0.5);
      laser.position.y = 0.13;
      laser.rotation.y = -Math.atan2(dir.z, dir.x);
      group.add(laser);
      laserMeshes.push({ laser, laserMat, tLaser: a.tLaser });
    }

    if (a.kind === 'delete') {
      const pCount = 300;
      const pPos = new Float32Array(pCount * 3);
      const pVel = new Float32Array(pCount * 3);
      const pSize = new Float32Array(pCount);
      const pSeed = new Float32Array(pCount);
      for (let k = 0; k < pCount; k++) {
        pPos[k * 3] = startW.x;
        pPos[k * 3 + 1] = 0.14;
        pPos[k * 3 + 2] = startW.z;
        const theta = rand() * Math.PI * 2;
        const phi = (rand() - 0.15) * Math.PI * 0.65;
        const spd = 0.45 + rand() * 1.45;
        pVel[k * 3] = Math.cos(theta) * Math.cos(phi) * spd;
        pVel[k * 3 + 1] = Math.abs(Math.sin(phi)) * spd + 0.3;
        pVel[k * 3 + 2] = Math.sin(theta) * Math.cos(phi) * spd;
        pSize[k] = 7.0 + rand() * 16.0;
        pSeed[k] = rand();
      }
      const bGeo = new THREE.BufferGeometry();
      bGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
      bGeo.setAttribute('aVelocity', new THREE.BufferAttribute(pVel, 3));
      bGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
      bGeo.setAttribute('aSeed', new THREE.BufferAttribute(pSeed, 1));
      const bMat = new THREE.ShaderMaterial({
        uniforms: { uBurst: { value: 0 }, uPx: { value: window.devicePixelRatio * 24 } },
        vertexShader: ANNIHILATE_PARTICLE_VERT,
        fragmentShader: ANNIHILATE_PARTICLE_FRAG,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const points = new THREE.Points(bGeo, bMat);
      group.add(points);

      const shockMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const shock = new THREE.Mesh(new THREE.RingGeometry(0.18, 0.25, 36), shockMat);
      shock.rotation.x = -Math.PI / 2;
      shock.position.set(startW.x, 0.08, startW.z);
      group.add(shock);
      bursts.push({ points, bMat, shock, shockMat, delTime: a.delTime });
    }
  });

  // 4,096 vs 1,034 Volume Pillars (78.5-85.0s)
  const pilBigMat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0, wireframe: true });
  const pilBig = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 1.1), pilBigMat);
  pilBig.position.set(-3.1, 1.8, -2.2);
  const pilSlimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const pilSlim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.85), pilSlimMat);
  pilSlim.position.set(3.1, 0.48, -2.2);
  group.add(pilBig, pilSlim);

  const colIdle = new THREE.Color(0x4b5a73);
  const colOrange = new THREE.Color(0xff6a1a);
  const colCyan = new THREE.Color(0x38bdf8);
  const colRed = new THREE.Color(0xff4d3d);
  const colGreen = new THREE.Color(0x22c55e);

  function update(t, pixelRatio) {
    const env = timeEnvelope(t, 13.2, 14.0, 84.4, 85.4);
    group.visible = env > 0.002;
    if (!group.visible) return { bloomBoost: 0, flash: 0 };

    // Ch 02 Beat 1 (13.5-17.0s): 3 Paradigms
    const pEnv = timeEnvelope(t, 13.4, 14.2, 16.5, 17.3);
    paradigmsGroup.visible = pEnv > 0.005;
    if (paradigmsGroup.visible) {
      txtMat.opacity = pEnv * 0.9;
      binMat.opacity = pEnv * 0.85;
      pGrid.material.opacity = pEnv * 0.92;
      pGrid.rotation.y = t * 0.45;
    }

    // Ch 02 Beat 2 (17.0-21.5s): Vocab Rail Docking
    const vocabEnv = timeEnvelope(t, 16.8, 17.5, 21.0, 21.9);
    vocabRig.visible = vocabEnv > 0.005;
    if (vocabRig.visible) {
      const dockP = easeOutCubic(timeProgress(t, 17.4, 20.0));
      tfLayers.forEach(({ mat }, i) => { mat.opacity = vocabEnv * (0.4 + 0.2 * Math.sin(t * 4 + i)); });
      vLlmMat.opacity = vocabEnv * 0.78;
      vGridMat.opacity = vocabEnv * 0.94;
      vOffMat.opacity = vocabEnv * 0.96;
      vGrid.position.set(lerp(3.8, 1.35, dockP), 0.55, 0.4);
      vOff.position.set(lerp(5.2, 2.42, dockP), 0.55, 0.4);
    }

    // Ch 02 Beat 3 (21.5-25.0s): 1,024 Lattice Shatter Deployment
    const shatterP = timeProgress(t, 21.5, 24.6);
    gridHelper.material.opacity = env * smoothstep(0.15, 0.85, shatterP) * 0.44;
    latticeMat.uniforms.uTime.value = t;
    latticeMat.uniforms.uWave.value = timeEnvelope(t, 22.5, 24.5, 35.0, 38.0);

    const heatModeP = timeEnvelope(t, 29.3, 30.0, 33.6, 34.4);
    const colorAttr = instGeo.attributes.aColor;
    const scaleAttr = instGeo.attributes.aScale;
    const alphaAttr = instGeo.attributes.aAlpha;
    const liftAttr = instGeo.attributes.aLift;

    for (let idx = 0; idx < TOTAL_NODES; idx++) {
      const m = nodeMeta[idx];
      const fly = easeOutCubic(clamp((shatterP - m.delay * 0.55) / 0.55, 0, 1));
      if (shatterP < 0.999) {
        dummy.position.lerpVectors(m.startPos, m.wp, fly);
        dummy.updateMatrix();
        latticeMesh.setMatrixAt(idx, dummy.matrix);
      } else if (t < 25.2) {
        dummy.position.copy(m.wp);
        dummy.updateMatrix();
        latticeMesh.setMatrixAt(idx, dummy.matrix);
      }
      const wake = Math.exp(-Math.pow(fly - 0.78, 2) * 24.0);
      const c = colIdle.clone().lerp(colOrange, wake * 0.9);
      if (heatModeP > 0.05) c.lerp(m.i < 16 ? colRed : colCyan, heatModeP * 0.35);
      colorAttr.setXYZ(idx, c.r, c.g, c.b);
      scaleAttr.setX(idx, 0.72 + wake * 0.9);
      alphaAttr.setX(idx, env * smoothstep(0.0, 0.25, fly) * (0.45 + wake * 0.55));
      liftAttr.setX(idx, wake * 0.28);
    }
    latticeMesh.instanceMatrix.needsUpdate = true;
    colorAttr.needsUpdate = true;
    scaleAttr.needsUpdate = true;
    alphaAttr.needsUpdate = true;
    liftAttr.needsUpdate = true;

    // 3D Bicycle + Ch 03 Beat 1 Preprocessing (25.0-29.5s)
    const bikeOnBoard = timeEnvelope(t, 23.4, 24.8, 84.4, 85.2);
    const padPhase = timeEnvelope(t, 25.0, 25.4, 26.3, 26.7);
    const cropPhase = timeEnvelope(t, 26.6, 27.0, 27.9, 28.3);
    padBarMat.opacity = padPhase * 0.65;
    cropBladeMat.opacity = cropPhase * 0.92;
    cropL.position.set(-1.35, 0.11, 0);
    cropR.position.set(1.35, 0.11, 0);
    boardBike.group.scale.setScalar(1.0 - padPhase * 0.24);
    boardBike.setOpacity(bikeOnBoard * (heatModeP > 0.2 ? 0.35 : 0.76));
    boardBike.setColor(t > 78.2 ? 0x22c55e : cropPhase > 0.2 ? 0xff4d3d : 0x38bdf8);

    // Ch 03 Beat 3 (34.0-38.0s): Red BBox Failure
    failBoxMat.opacity = timeEnvelope(t, 33.9, 34.5, 37.4, 38.2) * (0.65 + 0.35 * Math.sin(t * 16.0));

    // Analytical Bicycle SDF Field
    const morphEnv = timeEnvelope(t, 37.8, 38.6, 84.4, 85.2);
    if (heatModeP > 0.01) {
      morphMat.uniforms.uHeatMode.value = 1.0;
      morphMat.uniforms.uOpacity.value = heatModeP * env;
      morphMat.uniforms.uScanX.value = lerp(1.15, -1.15, timeProgress(t, 29.6, 33.8));
    } else {
      morphMat.uniforms.uHeatMode.value = 0.0;
      morphMat.uniforms.uOpacity.value = morphEnv;
    }
    morphMat.uniforms.uTime.value = t;
    morphMat.uniforms.uBandReveal.value = smoothstep(59.4, 60.5, t);
    morphMat.uniforms.uSweepAngle.value = smoothstep(59.5, 62.6, t);
    morphMat.uniforms.uTightness.value = smoothstep(78.0, 80.5, t);

    // Ch 04 (38.0-51.0s): SAM Lens + 8 Glass Strata Sort & Greedy Drop
    const ch04Env = timeEnvelope(t, 38.0, 38.8, 50.4, 51.2);
    lensRing.visible = ch04Env > 0.005;
    lensRingMat.opacity = ch04Env * 0.74;
    lensRing.rotation.z = t * 0.6;

    const sortP = easeOutCubic(timeProgress(t, 42.0, 46.0));
    strataMeshes.forEach(({ st, sGroup, mat, barMat, pillar, pilMat }) => {
      const appear = easeOutCubic(timeProgress(t, 38.3 + st.initSlot * 0.3, 39.6 + st.initSlot * 0.3));
      const dropStart = 46.4 + st.sortRank * 0.52;
      const dropP = easeOutCubic(timeProgress(t, dropStart, dropStart + 0.75));
      sGroup.visible = ch04Env > 0.005 && appear > 0.01;
      pillar.visible = sGroup.visible && st.keep && dropP > 0.05;
      if (!sGroup.visible) return;
      const hoverSlot = lerp(st.initSlot, st.sortRank, sortP);
      const hoverY = 0.65 + (7 - hoverSlot) * 0.25;
      if (st.keep) {
        const y = lerp(hoverY, 0.08 + st.sortRank * 0.02, dropP);
        sGroup.position.set(st.x, y, st.z);
        mat.opacity = ch04Env * appear * 0.5;
        barMat.opacity = ch04Env * appear * (1 - dropP * 0.85) * 0.85;
        pillar.position.set(st.x, y * 0.5, st.z);
        pillar.scale.set(1, Math.max(0.04, y), 1);
        pilMat.opacity = ch04Env * (1 - dropP * 0.55) * 0.65;
      } else {
        const vapor = timeProgress(t, dropStart + 0.15, dropStart + 0.7);
        sGroup.position.set(st.x, hoverY - dropP * 0.3, st.z);
        sGroup.scale.setScalar(1 + vapor * 0.45);
        mat.opacity = ch04Env * appear * (1 - vapor) * 0.75;
        barMat.opacity = ch04Env * appear * (1 - vapor) * 0.8;
      }
    });

    // Ch 05 Beat 2 (55.0-59.5s): 64x64 Quadratic Vocab Tower Dolly Zoom & Crash
    const bloatEnv = timeEnvelope(t, 55.0, 55.8, 58.9, 59.7);
    bloatTower.visible = bloatEnv > 0.005;
    if (bloatTower.visible) {
      const collapse = easeOutExpo(timeProgress(t, 58.3, 59.5));
      bloatTower.scale.set(1, Math.max(0.02, 1 - collapse), 1);
      bloatTower.position.y = 2.2 * Math.max(0.02, 1 - collapse);
      bloatTowerMat.opacity = bloatEnv * (0.55 + 0.3 * Math.sin(t * 14.0));
    }

    // Ch 05 Beat 3 (59.5-63.0s): Orbiting Morphological Kernel K
    const kEnv = timeEnvelope(t, 59.5, 60.0, 62.6, 63.2);
    kernelBox.visible = kEnv > 0.005;
    if (kernelBox.visible) {
      const ang = timeProgress(t, 59.5, 62.8) * Math.PI * 2;
      kernelBox.position.set(Math.cos(ang) * 2.25, 0.14, Math.sin(ang) * 1.45);
      kernelBox.rotation.y = -ang;
      kernelMat.opacity = kEnv * 0.94;
    }

    // Ch 05 & Ch 06 (62.0-85.0s): 8 Ruby Anchors -> Lasers -> <DELETE> Bursts
    const anchorEnv = timeEnvelope(t, 61.8, 62.5, 84.4, 85.2);
    const insideLockP = smoothstep(69.5, 71.2, t);

    probeRings.forEach(({ probeGroup, probeMat, kind, tStart }) => {
      const pEnv = timeEnvelope(t, tStart, tStart + 0.35, tStart + (kind === 'ring' ? 2.4 : 1.3), tStart + (kind === 'ring' ? 2.8 : 1.6));
      probeGroup.visible = pEnv > 0.01;
      probeMat.opacity = pEnv * (0.65 + 0.25 * Math.sin(t * 9.0));
    });

    laserMeshes.forEach(({ laser, laserMat, tLaser }) => {
      const lP = easeOutExpo(timeProgress(t, tLaser, tLaser + 1.9));
      laser.visible = anchorEnv > 0.01 && lP > 0.005;
      laserMat.uniforms.uProgress.value = lP;
      laserMat.uniforms.uTime.value = t;
      laserMat.uniforms.uOpacity.value = timeEnvelope(t, tLaser - 0.1, tLaser + 0.25, 78.5, 80.5);
    });

    let bloomBoost = 0;
    let flash = 0;

    anchorMeshes.forEach(({ a, startW, endW, crystal, mat, halo, haloMat }, idx) => {
      const dropP = easeOutCubic(timeProgress(t, 62.0 + idx * 0.3, 62.9 + idx * 0.3));
      const vis = anchorEnv * dropP;
      crystal.visible = vis > 0.01;
      halo.visible = vis > 0.01;
      if (!crystal.visible) return;

      const dropY = lerp(2.6, 0.15, dropP);
      let pos = startW.clone();
      let c = colRed.clone();
      let opacity = vis;
      let sc = 1.0;

      if (a.kind === 'inside') {
        c.lerp(colGreen, insideLockP);
      } else if (a.kind === 'ring') {
        const lP = easeOutExpo(timeProgress(t, a.tLaser, a.tLaser + 1.9));
        pos.lerpVectors(startW, endW, lP);
        c.lerp(colCyan, smoothstep(0.05, 0.5, lP)).lerp(colGreen, smoothstep(0.75, 1.0, lP));
      } else if (a.kind === 'delete') {
        const charge = timeProgress(t, a.delTime - 0.45, a.delTime);
        if (charge > 0 && t < a.delTime) {
          sc = lerp(1.0, 0.45, charge);
          c.lerp(new THREE.Color(0xffffff), charge);
        }
        const delP = timeProgress(t, a.delTime, a.delTime + 0.25);
        if (delP > 0) {
          c.setHex(0xffffff);
          opacity *= 1 - smoothstep(0.05, 0.35, delP);
        }
      }

      crystal.position.set(pos.x, dropY, pos.z);
      crystal.rotation.y = t * 1.5 + idx;
      crystal.scale.setScalar(sc);
      mat.color.copy(c);
      mat.opacity = opacity;
      halo.position.set(pos.x, 0.04, pos.z);
      haloMat.color.copy(c);
      haloMat.opacity = opacity * 0.78;
      halo.scale.setScalar(1.0 + 0.18 * Math.sin(t * 5.0 + idx));
    });

    bursts.forEach(({ points, bMat, shock, shockMat, delTime }) => {
      const b = timeProgress(t, delTime, delTime + 1.6);
      points.visible = b > 0.002 && b < 0.998;
      shock.visible = b > 0.002 && b < 0.55;
      bMat.uniforms.uBurst.value = b;
      bMat.uniforms.uPx.value = pixelRatio * 26;
      if (shock.visible) {
        const sp = b / 0.55;
        shock.scale.setScalar(1.0 + easeOutExpo(sp) * 6.5);
        shockMat.opacity = (1 - sp) * 0.92;
      }
      if (b > 0.0 && b < 0.35) {
        const spike = Math.exp(-Math.pow((b - 0.05) * 11.0, 2));
        bloomBoost = Math.max(bloomBoost, spike * 0.62);
        flash = Math.max(flash, spike * 0.22);
      }
    });

    const volEnv = timeEnvelope(t, 78.2, 79.2, 84.4, 85.2);
    pilBig.visible = volEnv > 0.005;
    pilSlim.visible = volEnv > 0.005;
    if (pilBig.visible) {
      const squash = easeOutCubic(timeProgress(t, 80.0, 82.2));
      pilBig.scale.set(1, Math.max(0.15, 1 - squash * 0.78), 1);
      pilBig.position.y = 1.8 * Math.max(0.15, 1 - squash * 0.78);
      pilBigMat.opacity = volEnv * 0.55;
      pilSlimMat.opacity = volEnv * 0.88;
    }

    // 3D -> 2D diegetic labels anchored directly to active physical structures
    const projectedAnchors = [];
    if (pEnv > 0.05) {
      projectedAnchors.push(
        { id: 'p-txt', pos: new THREE.Vector3(-3.4, 1.55, 0), textZh: '1D 文本坐标 · 格式脆弱', textEn: '1D TEXT · FRAGILE', opacity: pEnv },
        { id: 'p-bin', pos: new THREE.Vector3(0.0, 1.45, 0), textZh: '1D Bin · 丢失 2D 邻接', textEn: '1D BIN · NO 2D TOPOLOGY', opacity: pEnv },
        { id: 'p-grd', pos: new THREE.Vector3(3.2, 1.75, 0), textZh: '2D Grid Token · 原生空间', textEn: '2D GRID TOKEN · NATIVE 2D', opacity: pEnv }
      );
    }
    if (vocabEnv > 0.05) {
      projectedAnchors.push(
        { id: 'v-llm', pos: new THREE.Vector3(-1.1, 1.1, 0.4), textZh: '原词表 LLM VOCAB', textEn: 'BASE LLM VOCAB', opacity: vocabEnv },
        { id: 'v-grd', pos: new THREE.Vector3(vGrid.position.x, 1.1, 0.4), textZh: '+1,024 <GRID>', textEn: '+1,024 <GRID>', opacity: vocabEnv },
        { id: 'v-off', pos: new THREE.Vector3(vOff.position.x, 1.1, 0.4), textZh: '+10 <OFF>/<DEL>', textEn: '+10 <OFF>/<DEL>', opacity: vocabEnv }
      );
    }
    if (heatModeP > 0.05) {
      projectedAnchors.push(
        { id: 'h-1d', pos: new THREE.Vector3(-2.1, 0.45, -1.6), textZh: '1D 文本 · 碎片化注意力', textEn: '1D TEXT · FRAGMENTED ATTN', opacity: heatModeP },
        { id: 'h-2d', pos: new THREE.Vector3(2.1, 0.45, -1.6), textZh: '2D Grid · 局部聚焦', textEn: '2D GRID · LOCALIZED ATTN', opacity: heatModeP }
      );
    }
    if (ch04Env > 0.05) {
      projectedAnchors.push(
        { id: 'sam-lens', pos: new THREE.Vector3(0, 2.95, 0), textZh: '冻结 SAM 光学透镜', textEn: 'FROZEN SAM LENS', opacity: ch04Env },
        { id: 'sam-sort', pos: new THREE.Vector3(2.1, 1.35, 0.45), textZh: 'IoU 贪心筛选 · 均 8.7 tok', textEn: 'GREEDY IoU · AVG 8.7 TOK', opacity: ch04Env }
      );
    }
    if (bloatEnv > 0.05) {
      projectedAnchors.push(
        { id: 'bloat-64', pos: new THREE.Vector3(0, 3.85, 0), textZh: '64×64 = 4,096 词表膨胀', textEn: '64×64 = 4,096 VOCAB BLOAT', opacity: bloatEnv }
      );
    }
    const morphLblEnv = timeEnvelope(t, 59.6, 60.4, 65.0, 65.8);
    if (morphLblEnv > 0.05) {
      projectedAnchors.push(
        { id: 'm-e', pos: new THREE.Vector3(-1.3, 0.35, 0.4), textZh: 'E · 内部核 / INSIDE', textEn: 'E · ERODED INSIDE', opacity: morphLblEnv },
        { id: 'm-d', pos: new THREE.Vector3(2.4, 0.35, -0.5), textZh: 'D · 边缘环 / RING', textEn: 'D · DILATED RING', opacity: morphLblEnv }
      );
    }
    const offLblEnv = timeEnvelope(t, 69.6, 70.4, 77.6, 78.4);
    if (offLblEnv > 0.05) {
      projectedAnchors.push(
        { id: 'o-lock', pos: anchorMeshes[0].crystal.position.clone().add(new THREE.Vector3(0, 0.45, 0)), textZh: '<OFF_0,0> 锁定', textEn: '<OFF_0,0> LOCK', opacity: offLblEnv },
        { id: 'o-shift', pos: anchorMeshes[4].crystal.position.clone().add(new THREE.Vector3(0, 0.48, 0)), textZh: '<OFF_-1,+1> 亚网格精修', textEn: '<OFF_-1,+1> SHIFT', opacity: offLblEnv },
        { id: 'o-del', pos: anchorMeshes[6].startW.clone().add(new THREE.Vector3(0, 0.48, 0)), textZh: '<DELETE> ∅ 剔除误报', textEn: '<DELETE> ∅ PRUNE', opacity: timeEnvelope(t, 74.0, 74.6, 77.5, 78.2) }
      );
    }
    if (volEnv > 0.05) {
      projectedAnchors.push(
        { id: 'vol-big', pos: new THREE.Vector3(-3.1, 2.1, -2.2), textZh: '64×64 · 4,096 tok', textEn: '64×64 · 4,096 TOK', opacity: volEnv },
        { id: 'vol-slim', pos: new THREE.Vector3(3.1, 1.35, -2.2), textZh: '32×32+10 · 1,034 (-3,072)', textEn: '32×32+10 · 1,034 (-3,072)', opacity: volEnv }
      );
    }

    return { bloomBoost, flash, projectedAnchors };
  }

  return { group, update };
}
