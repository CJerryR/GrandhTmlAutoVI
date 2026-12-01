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
 * Unified High-Complexity Spatial Lattice Rig driving Acts 02 -> 05 (26s - 146s):
 * - Act 02 (26-54s): 3D Transformer Stack + Vocab Rail Docking -> 1,024 Comet Shatter -> 32x32 Lattice -> Dual-Lens Laser Scan -> BBox Failure
 * - Act 03 (54-82s): Frozen SAM Optical Lens -> 10 Holographic Glass Strata with IoU Bars -> Mid-Air Magnetic Sort -> Greedy Drop + Red X Vaporize
 * - Act 04 (82-108s): 64x64 Quadratic Vocab Tower Collapse -> Morphological Kernel Orbit Sweep (E/D/B) -> 8 Faceted Ruby Coarse Anchors Rain
 * - Act 05 (108-146s): 3D Offset Compass + <DELETE> Prism -> Inside Lock -> 3x3 Radar Probe + Braided Cyan Tractor Beams -> 0.6s Implosion + 300-Particle Annihilation -> Zipper Snap + 4,096 vs 1,034 Volume Pillars
 */
export function createAct02To05Lattice(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // 1) Base 32x32 optical grid lines
  const gridHelper = new THREE.GridHelper(BOARD_SIZE, GRID_N, 0x2c374c, 0x161d29);
  gridHelper.position.y = -0.02;
  gridHelper.material.transparent = true;
  gridHelper.material.opacity = 0;
  group.add(gridHelper);

  // 2) Analytical Bicycle SDF Field (Morphology E/D/B + Dual-Lens 1D vs 2D Heatmap)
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

  // Subtle 3D Bicycle wireframe hologram resting on the optical board
  const boardBike = createBicycleGroup(0x38bdf8, 1.48);
  boardBike.group.rotation.x = -Math.PI / 2;
  boardBike.group.position.set(0, 0.06, 0);
  group.add(boardBike.group);

  // 3) Act 02 Beat 2.1: 3D Transformer Stack + Vocab Embedding Rail Docking
  const vocabRig = new THREE.Group();
  const tfLayers = [];
  for (let l = 0; l < 4; l++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x1e293b,
      transparent: true,
      opacity: 0,
      wireframe: true,
    });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 1.4), mat);
    slab.position.set(0, 1.55 + l * 0.34, -0.8);
    vocabRig.add(slab);
    tfLayers.push({ slab, mat });
  }
  const vLlmMat = new THREE.MeshBasicMaterial({ color: 0x475569, transparent: true, opacity: 0 });
  const vLlm = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.28, 0.8), vLlmMat);
  vLlm.position.set(-1.1, 0.55, 0.4);
  vocabRig.add(vLlm);

  const vGridMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const vGrid = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 0.8), vGridMat);
  vocabRig.add(vGrid);

  const vOffMat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  const vOff = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.28, 0.8), vOffMat);
  vocabRig.add(vOff);
  group.add(vocabRig);

  // Act 02->03 Transition: Red Bounding-Box failure wrap around hollow bicycle
  const failBoxMat = new THREE.LineBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
  const failBox = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(4.6, 0.14, 2.75)),
    failBoxMat
  );
  failBox.position.set(0, 0.12, 0.05);
  group.add(failBox);

  // 4) 1,024 Instanced 32x32 Optical Lattice Nodes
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
        delay: rand() * 0.48,
      });
    }
  }
  latticeMesh.instanceMatrix.needsUpdate = true;
  group.add(latticeMesh);

  // 5) Act 03: Frozen SAM Optical Lens + 10 Holographic Glass Strata with IoU Bars
  const samLensGroup = new THREE.Group();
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
  samLensGroup.add(lensRing);
  group.add(samLensGroup);

  const strataSpecs = [
    // Unsorted initial index vs sorted rank (rank 0 = highest IoU)
    { x: -1.55, z: 0.45, r: 0.86, iou: 0.91, initSlot: 3, sortRank: 0, keep: true, col: 0x22c55e },
    { x: 1.55, z: 0.45, r: 0.86, iou: 0.88, initSlot: 6, sortRank: 1, keep: true, col: 0x22c55e },
    { x: -0.25, z: -0.15, r: 0.72, iou: 0.79, initSlot: 0, sortRank: 2, keep: true, col: 0x38bdf8 },
    { x: 0.85, z: -0.68, r: 0.55, iou: 0.72, initSlot: 5, sortRank: 3, keep: true, col: 0x38bdf8 },
    { x: -0.62, z: -0.78, r: 0.52, iou: 0.65, initSlot: 2, sortRank: 4, keep: true, col: 0xff6a1a },
    { x: 1.12, z: -0.98, r: 0.44, iou: 0.58, initSlot: 7, sortRank: 5, keep: true, col: 0x22c55e },
    // 2 redundant overlapping duplicates -> vaporize with red X!
    { x: -1.42, z: 0.38, r: 0.78, iou: 0.44, initSlot: 1, sortRank: 6, keep: false, col: 0xff4d3d },
    { x: 1.38, z: 0.36, r: 0.75, iou: 0.39, initSlot: 4, sortRank: 7, keep: false, col: 0xff4d3d },
  ];

  const strataMeshes = strataSpecs.map((st) => {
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
    const plate = new THREE.Mesh(ringGeo, mat);
    sGroup.add(plate);

    // Vertical IoU energy bar beside each glass plate
    const barMat = new THREE.MeshBasicMaterial({ color: st.col, transparent: true, opacity: 0 });
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.08, st.iou * 1.1, 0.08), barMat);
    bar.position.set(st.r + 0.16, st.iou * 0.55, 0);
    sGroup.add(bar);

    // Pillar connecting winning plate down to lattice
    const pilMat = new THREE.MeshBasicMaterial({
      color: st.col,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.0, 8), pilMat);
    group.add(pillar);
    group.add(sGroup);

    return { st, sGroup, mat, bar, barMat, pillar, pilMat };
  });

  // 6) Act 04 Beat 4.1: 64x64 Quadratic Vocab Tower (4,096 bloat -> collapses back!)
  const bloatTowerMat = new THREE.LineBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0 });
  const bloatTower = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(BOARD_SIZE * 0.96, 4.4, BOARD_SIZE * 0.96)),
    bloatTowerMat
  );
  bloatTower.position.y = 2.2;
  group.add(bloatTower);

  // Act 04 Beat 4.2: Glowing morphological structuring kernel K orbiting the bicycle
  const kernelMat = new THREE.MeshBasicMaterial({
    color: 0xff6a1a,
    transparent: true,
    opacity: 0,
    wireframe: true,
  });
  const kernelBox = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.12, 0.38), kernelMat);
  group.add(kernelBox);

  // 7) Act 04 & Act 05: 8 Faceted Ruby Crystal Anchors on Bicycle
  // 4 Inside bike, 2 Ring slightly outside tires -> pulled onto tire by cyan laser, 2 Empty Air -> <DELETE>
  const anchors = [
    { i: 9, j: 18, kind: 'inside', di: 0, dj: 0 },   // rear wheel rim
    { i: 22, j: 18, kind: 'inside', di: 0, dj: 0 },  // front wheel rim
    { i: 15, j: 16, kind: 'inside', di: 0, dj: 0 },  // diamond frame center
    { i: 13, j: 12, kind: 'inside', di: 0, dj: 0 },  // saddle/top tube
    // Ring exterior points (just outside front tire & handlebar -> laser-pulled in!)
    { i: 25, j: 16, kind: 'ring', di: -1.7, dj: 0.9, tLaser: 120.8 },
    { i: 22, j: 8, kind: 'ring', di: -1.3, dj: 1.5, tLaser: 125.0 },
    // Far empty-air false positives (annihilated by <DELETE> after 0.6s charge-up!)
    { i: 26, j: 26, kind: 'delete', di: 0, dj: 0, delTime: 132.2 },
    { i: 6, j: 7, kind: 'delete', di: 0, dj: 0, delTime: 134.4 },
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

    // 3x3 holographic neighborhood probe grid (for both Ring & Delete anchors!)
    if (a.kind === 'ring' || a.kind === 'delete') {
      const probeGroup = new THREE.Group();
      const step = BOARD_SIZE / GRID_N;
      const cellGeo = new THREE.EdgesGeometry(new THREE.PlaneGeometry(step * 0.92, step * 0.92));
      cellGeo.rotateX(-Math.PI / 2);
      const probeMat = new THREE.LineBasicMaterial({
        color: a.kind === 'ring' ? 0x38bdf8 : 0xf43f5e,
        transparent: true,
        opacity: 0,
      });
      for (let ox = -1; ox <= 1; ox++) {
        for (let oz = -1; oz <= 1; oz++) {
          const cell = new THREE.LineSegments(cellGeo, probeMat);
          cell.position.set(startW.x + ox * step, 0.06, startW.z + oz * step);
          probeGroup.add(cell);
        }
      }
      group.add(probeGroup);
      probeRings.push({ probeGroup, probeMat, kind: a.kind, tStart: a.kind === 'ring' ? a.tLaser - 1.2 : a.delTime - 1.8 });
    }

    if (a.kind === 'ring') {
      const dir = new THREE.Vector3().subVectors(endW, startW);
      const len = dir.length();
      const laserGeo = new THREE.PlaneGeometry(len, 0.16);
      laserGeo.rotateX(-Math.PI / 2);
      const laserMat = new THREE.ShaderMaterial({
        uniforms: {
          uProgress: { value: 0 },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
          uColor: { value: new THREE.Color(0x38bdf8) },
        },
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
      // 300 GPU spark particles + expanding shockwave ring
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
        const spd = 0.4 + rand() * 1.45;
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

  // Act 05 Beat 5.5: 4,096 vs 1,034 3D Vocab Volume Comparison Pillars
  const pilBigMat = new THREE.MeshBasicMaterial({ color: 0xff4d3d, transparent: true, opacity: 0, wireframe: true });
  const pilBig = new THREE.Mesh(new THREE.BoxGeometry(1.1, 3.6, 1.1), pilBigMat);
  pilBig.position.set(-3.1, 1.8, -2.2);
  group.add(pilBig);

  const pilSlimMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0 });
  const pilSlim = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.95, 0.85), pilSlimMat);
  pilSlim.position.set(3.1, 0.48, -2.2);
  group.add(pilSlim);

  const colIdle = new THREE.Color(0x4b5a73);
  const colOrange = new THREE.Color(0xff6a1a);
  const colCyan = new THREE.Color(0x38bdf8);
  const colRed = new THREE.Color(0xff4d3d);
  const colGreen = new THREE.Color(0x22c55e);

  function update(t, pixelRatio) {
    const env = timeEnvelope(t, 25.5, 27.2, 144.8, 146.8);
    group.visible = env > 0.002;
    if (!group.visible) return { bloomBoost: 0, flash: 0 };

    // Act 02 Beat 2.1: Transformer Stack + Vocab Docking (26-35s)
    const vocabEnv = timeEnvelope(t, 26.0, 27.5, 33.8, 35.5);
    vocabRig.visible = vocabEnv > 0.005;
    if (vocabRig.visible) {
      const dockP = easeOutCubic(timeProgress(t, 28.0, 32.0));
      tfLayers.forEach(({ mat }, i) => {
        mat.opacity = vocabEnv * (0.38 + 0.18 * Math.sin(t * 3.0 + i));
      });
      vLlmMat.opacity = vocabEnv * 0.78;
      vGridMat.opacity = vocabEnv * 0.92;
      vOffMat.opacity = vocabEnv * 0.95;
      vGrid.position.set(lerp(3.8, 1.35, dockP), 0.55, 0.4);
      vOff.position.set(lerp(5.2, 2.42, dockP), 0.55, 0.4);
    }

    // 1,024 Lattice Shatter Flight (34-43s)
    const shatterP = timeProgress(t, 34.0, 40.5);
    gridHelper.material.opacity = env * smoothstep(0.15, 0.85, shatterP) * 0.44;
    latticeMat.uniforms.uTime.value = t;
    latticeMat.uniforms.uWave.value = timeEnvelope(t, 36.0, 39.0, 52.0, 55.0);

    const heatModeP = timeEnvelope(t, 42.5, 44.0, 50.8, 52.2);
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
      } else if (t < 41.2) {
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

    // 3D Bicycle hologram visible on the optical board once lattice lands
    const bikeOnBoard = timeEnvelope(t, 38.0, 41.0, 144.0, 146.0);
    boardBike.setOpacity(bikeOnBoard * (heatModeP > 0.2 ? 0.35 : 0.72));
    boardBike.setColor(t > 138.0 ? 0x22c55e : 0x38bdf8);

    // Act 02->03 Transition: Red BBox failure wrap around hollow bicycle (51-54.5s)
    failBoxMat.opacity = timeEnvelope(t, 50.8, 51.6, 53.8, 54.8) * (0.65 + 0.35 * Math.sin(t * 14.0));

    // Analytical Bicycle SDF Field (Heatmap scan in Act 02, Morphology in Acts 03-05)
    const morphEnv = timeEnvelope(t, 53.5, 55.5, 144.8, 146.2);
    if (heatModeP > 0.01) {
      morphMat.uniforms.uHeatMode.value = 1.0;
      morphMat.uniforms.uOpacity.value = heatModeP * env;
      morphMat.uniforms.uScanX.value = lerp(1.15, -1.15, timeProgress(t, 43.2, 50.5));
    } else {
      morphMat.uniforms.uHeatMode.value = 0.0;
      morphMat.uniforms.uOpacity.value = morphEnv;
    }
    morphMat.uniforms.uTime.value = t;
    morphMat.uniforms.uBandReveal.value = smoothstep(89.0, 91.5, t);
    morphMat.uniforms.uSweepAngle.value = smoothstep(89.2, 97.5, t);
    morphMat.uniforms.uTightness.value = smoothstep(137.5, 141.5, t);

    // Act 03: Frozen SAM Optical Lens + 10 Holographic Glass Strata Sort & Greedy Drop (54-82s)
    const act03Env = timeEnvelope(t, 54.0, 56.0, 80.5, 82.5);
    samLensGroup.visible = act03Env > 0.005;
    lensRingMat.opacity = act03Env * 0.72;
    lensRing.rotation.z = t * 0.45;

    const sortP = easeOutCubic(timeProgress(t, 62.2, 68.5));
    strataMeshes.forEach(({ st, sGroup, mat, barMat, pillar, pilMat }) => {
      const appear = easeOutCubic(timeProgress(t, 55.2 + st.initSlot * 0.45, 57.5 + st.initSlot * 0.45));
      const dropStart = 69.2 + st.sortRank * 1.15;
      const dropP = easeOutCubic(timeProgress(t, dropStart, dropStart + 1.4));

      sGroup.visible = act03Env > 0.005 && appear > 0.01;
      pillar.visible = sGroup.visible && st.keep && dropP > 0.05;
      if (!sGroup.visible) return;

      const hoverSlot = lerp(st.initSlot, st.sortRank, sortP);
      const hoverY = 0.65 + (7 - hoverSlot) * 0.25;

      if (st.keep) {
        const y = lerp(hoverY, 0.08 + st.sortRank * 0.02, dropP);
        sGroup.position.set(st.x, y, st.z);
        mat.opacity = act03Env * appear * 0.48;
        barMat.opacity = act03Env * appear * (1 - dropP * 0.85) * 0.85;
        pillar.position.set(st.x, y * 0.5, st.z);
        pillar.scale.set(1, Math.max(0.04, y), 1);
        pilMat.opacity = act03Env * (1 - dropP * 0.55) * 0.65;
      } else {
        // Redundant duplicate: drops slightly, flashes crimson, vaporizes!
        const vapor = timeProgress(t, dropStart + 0.3, dropStart + 1.2);
        sGroup.position.set(st.x, hoverY - dropP * 0.3, st.z);
        sGroup.scale.setScalar(1 + vapor * 0.45);
        mat.opacity = act03Env * appear * (1 - vapor) * 0.72;
        barMat.opacity = act03Env * appear * (1 - vapor) * 0.8;
      }
    });

    // Act 04 Beat 4.1: 64x64 Quadratic Vocab Tower Rise & Collapse (82-89s)
    const bloatEnv = timeEnvelope(t, 82.2, 84.0, 87.2, 89.2);
    bloatTower.visible = bloatEnv > 0.005;
    if (bloatTower.visible) {
      const collapse = easeOutExpo(timeProgress(t, 87.0, 89.0));
      bloatTower.scale.set(1, Math.max(0.02, 1 - collapse), 1);
      bloatTower.position.y = 2.2 * Math.max(0.02, 1 - collapse);
      bloatTowerMat.opacity = bloatEnv * (0.55 + 0.3 * Math.sin(t * 10.0));
    }

    // Act 04 Beat 4.2: Orbiting morphological structuring kernel K (89-98s)
    const kEnv = timeEnvelope(t, 89.0, 90.0, 97.2, 98.4);
    kernelBox.visible = kEnv > 0.005;
    if (kernelBox.visible) {
      const ang = timeProgress(t, 89.2, 97.5) * Math.PI * 2;
      kernelBox.position.set(Math.cos(ang) * 2.25, 0.14, Math.sin(ang) * 1.45);
      kernelBox.rotation.y = -ang;
      kernelMat.opacity = kEnv * 0.92;
    }

    // Act 04 Beat 4.3 & Act 05: 8 Ruby Crystal Anchors -> Offset Lasers -> <DELETE> Annihilation
    const anchorEnv = timeEnvelope(t, 98.0, 99.8, 144.8, 146.2);
    const insideLockP = smoothstep(114.2, 118.5, t);

    probeRings.forEach(({ probeGroup, probeMat, kind, tStart }) => {
      const pEnv = timeEnvelope(t, tStart, tStart + 0.6, tStart + (kind === 'ring' ? 3.8 : 2.1), tStart + (kind === 'ring' ? 4.5 : 2.4));
      probeGroup.visible = pEnv > 0.01;
      probeMat.opacity = pEnv * (0.65 + 0.25 * Math.sin(t * 8.0));
    });

    laserMeshes.forEach(({ laser, laserMat, tLaser }) => {
      const lP = easeOutExpo(timeProgress(t, tLaser, tLaser + 3.2));
      laser.visible = anchorEnv > 0.01 && lP > 0.005;
      laserMat.uniforms.uProgress.value = lP;
      laserMat.uniforms.uTime.value = t;
      laserMat.uniforms.uOpacity.value = timeEnvelope(t, tLaser - 0.1, tLaser + 0.4, 138.0, 141.0);
    });

    let bloomBoost = 0;
    let flash = 0;

    anchorMeshes.forEach(({ a, startW, endW, crystal, mat, halo, haloMat }, idx) => {
      const dropP = easeOutCubic(timeProgress(t, 98.2 + idx * 0.55, 99.8 + idx * 0.55));
      const vis = anchorEnv * dropP;
      crystal.visible = vis > 0.01;
      halo.visible = vis > 0.01;
      if (!crystal.visible) return;

      const dropY = lerp(2.8, 0.15, dropP);
      let pos = startW.clone();
      let c = colRed.clone();
      let opacity = vis;
      let sc = 1.0;

      if (a.kind === 'inside') {
        c.lerp(colGreen, insideLockP);
      } else if (a.kind === 'ring') {
        const lP = easeOutExpo(timeProgress(t, a.tLaser, a.tLaser + 3.2));
        pos.lerpVectors(startW, endW, lP);
        c.lerp(colCyan, smoothstep(0.05, 0.5, lP)).lerp(colGreen, smoothstep(0.75, 1.0, lP));
      } else if (a.kind === 'delete') {
        // 0.6s tense implosion charge-up before explosion!
        const charge = timeProgress(t, a.delTime - 0.6, a.delTime);
        if (charge > 0 && t < a.delTime) {
          sc = lerp(1.0, 0.45, charge);
          c.lerp(new THREE.Color(0xffffff), charge);
        }
        const delP = timeProgress(t, a.delTime, a.delTime + 0.3);
        if (delP > 0) {
          c.setHex(0xffffff);
          opacity *= 1 - smoothstep(0.05, 0.35, delP);
        }
      }

      crystal.position.set(pos.x, dropY, pos.z);
      crystal.rotation.y = t * 1.4 + idx;
      crystal.scale.setScalar(sc);
      mat.color.copy(c);
      mat.opacity = opacity;

      halo.position.set(pos.x, 0.04, pos.z);
      haloMat.color.copy(c);
      haloMat.opacity = opacity * 0.78;
      halo.scale.setScalar(1.0 + 0.18 * Math.sin(t * 4.5 + idx));
    });

    // 300-Particle <DELETE> Annihilation Bursts + Shockwave Rings
    bursts.forEach(({ points, bMat, shock, shockMat, delTime }) => {
      const b = timeProgress(t, delTime, delTime + 2.2);
      points.visible = b > 0.002 && b < 0.998;
      shock.visible = b > 0.002 && b < 0.65;
      bMat.uniforms.uBurst.value = b;
      bMat.uniforms.uPx.value = pixelRatio * 26;
      if (shock.visible) {
        const sp = b / 0.65;
        shock.scale.setScalar(1.0 + easeOutExpo(sp) * 6.5);
        shockMat.opacity = (1 - sp) * 0.9;
      }
      if (b > 0.0 && b < 0.4) {
        const spike = Math.exp(-Math.pow((b - 0.05) * 11.0, 2));
        bloomBoost = Math.max(bloomBoost, spike * 0.62);
        flash = Math.max(flash, spike * 0.22);
      }
    });

    // Act 05 Beat 5.5: 4,096 vs 1,034 Vocab Volume Pillars (139-145s)
    const volEnv = timeEnvelope(t, 138.8, 140.2, 144.4, 146.0);
    pilBig.visible = volEnv > 0.005;
    pilSlim.visible = volEnv > 0.005;
    if (pilBig.visible) {
      const squash = easeOutCubic(timeProgress(t, 141.5, 143.8));
      pilBig.scale.set(1, Math.max(0.15, 1 - squash * 0.78), 1);
      pilBig.position.y = 1.8 * Math.max(0.15, 1 - squash * 0.78);
      pilBigMat.opacity = volEnv * 0.55;
      pilSlimMat.opacity = volEnv * 0.85;
    }

    return { bloomBoost, flash };
  }

  return { group, update };
}
