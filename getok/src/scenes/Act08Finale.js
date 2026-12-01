import * as THREE from 'three';
import { timeEnvelope, timeProgress, easeOutCubic, lerp, seededRandom } from '../math.js';

function buildWordmarkTargets(count) {
  const strokes = [
    [[-3.1, 0.7], [-3.9, 0.7]], [[-3.9, 0.7], [-3.9, -0.7]], [[-3.9, -0.7], [-3.1, -0.7]],
    [[-3.1, -0.7], [-3.1, -0.05]], [[-3.1, -0.05], [-3.5, -0.05]],
    [[-2.5, 0.7], [-1.75, 0.7]], [[-2.5, 0.7], [-2.5, -0.7]], [[-2.5, 0.0], [-1.9, 0.0]],
    [[-2.5, -0.7], [-1.75, -0.7]],
    [[-1.25, 0.7], [-0.25, 0.7]], [[-0.75, 0.7], [-0.75, -0.7]],
    [[0.45, 0.28], [0.95, 0.28]], [[0.95, 0.28], [1.15, 0.05]], [[1.15, 0.05], [1.15, -0.45]],
    [[1.15, -0.45], [0.95, -0.7]], [[0.95, -0.7], [0.45, -0.7]], [[0.45, -0.7], [0.25, -0.45]],
    [[0.25, -0.45], [0.25, 0.05]], [[0.25, 0.05], [0.45, 0.28]],
    [[1.75, 0.75], [1.75, -0.7]], [[1.75, -0.15], [2.55, 0.3]], [[1.98, -0.02], [2.62, -0.7]],
  ];
  const rand = seededRandom(808);
  const targets = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const cOrange = new THREE.Color(0xff6a1a);
  const cWhite = new THREE.Color(0xe6eaf2);
  const cCyan = new THREE.Color(0x38bdf8);

  for (let i = 0; i < count; i++) {
    const seg = strokes[i % strokes.length];
    const u = rand();
    const x = seg[0][0] + (seg[1][0] - seg[0][0]) * u + (rand() - 0.5) * 0.045 + 0.6;
    const y = seg[0][1] + (seg[1][1] - seg[0][1]) * u + (rand() - 0.5) * 0.045 + 0.22;
    targets[i * 3] = x;
    targets[i * 3 + 1] = y;
    targets[i * 3 + 2] = (rand() - 0.5) * 0.08;
    const c = x > 0.7 ? cOrange : i % 3 === 0 ? cCyan : cWhite;
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  return { targets, colors };
}

/**
 * Ch 12: Plug-and-Play Hot-Swap & Unified Finale (143.0s - 160.0s)
 */
export function createAct08Finale(scene) {
  const group = new THREE.Group();
  scene.add(group);

  const swapGroup = new THREE.Group();
  const topPrismMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, wireframe: true });
  const topPrism = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.72, 0.9), topPrismMat);
  topPrism.position.set(0, 0.85, 0);
  const samOldMat = new THREE.MeshBasicMaterial({ color: 0x64748b, transparent: true, opacity: 0 });
  const samOld = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.75), samOldMat);
  const sam2Mat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0 });
  const sam2 = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.56, 0.75), sam2Mat);
  const railMat = new THREE.LineBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0 });
  const rail = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-4.5, -0.35, 0), new THREE.Vector3(4.5, -0.35, 0)]),
    railMat
  );
  swapGroup.add(topPrism, samOld, sam2, rail);
  group.add(swapGroup);

  const count = 1024;
  const rand = seededRandom(909);
  const startPos = new Float32Array(count * 3);
  const curPos = new Float32Array(count * 3);
  const { targets, colors } = buildWordmarkTargets(count);
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 8;
    const rad = 2.6 + rand() * 3.8;
    startPos[i * 3] = Math.cos(angle) * rad;
    startPos[i * 3 + 1] = (rand() - 0.5) * 4.4;
    startPos[i * 3 + 2] = Math.sin(angle) * rad - 1.2;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(curPos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const pMat = new THREE.PointsMaterial({
    size: 0.088,
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(geo, pMat));

  const ring1Mat = new THREE.MeshBasicMaterial({ color: 0xff6a1a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring1 = new THREE.Mesh(new THREE.RingGeometry(3.85, 3.89, 96), ring1Mat);
  ring1.position.set(0, 0.18, -0.35);
  const ring2Mat = new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const ring2 = new THREE.Mesh(new THREE.RingGeometry(4.18, 4.21, 96), ring2Mat);
  ring2.position.set(0, 0.18, -0.5);
  group.add(ring1, ring2);

  function update(t) {
    const env = timeEnvelope(t, 142.6, 143.4, 161.0, 162.0);
    group.visible = env > 0.002;
    if (!group.visible) return { bloomBoost: 0, flash: 0 };

    const swapEnv = timeEnvelope(t, 142.8, 143.5, 152.8, 153.8);
    swapGroup.visible = swapEnv > 0.005;
    if (swapGroup.visible) {
      const slide = easeOutCubic(timeProgress(t, 147.5, 149.4));
      topPrismMat.opacity = swapEnv * 0.85;
      railMat.opacity = swapEnv * 0.6;
      samOld.position.set(lerp(0, -4.4, slide), -0.35, 0);
      samOldMat.opacity = swapEnv * (1 - slide * 0.85) * 0.8;
      sam2.position.set(lerp(4.4, 0, slide), -0.35, 0);
      sam2Mat.opacity = swapEnv * (0.2 + slide * 0.8) * 0.92;
    }

    const finEnv = timeEnvelope(t, 153.0, 154.0, 161.0, 162.0);
    const conv = easeOutCubic(timeProgress(t, 153.2, 157.0));
    const posAttr = geo.attributes.position;
    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      const helix = (1 - conv) * 0.65 * Math.sin(t * 2.4 + i * 0.12);
      posAttr.array[ix] = startPos[ix] + (targets[ix] - startPos[ix]) * conv + helix;
      posAttr.array[ix + 1] = startPos[ix + 1] + (targets[ix + 1] - startPos[ix + 1]) * conv;
      posAttr.array[ix + 2] = startPos[ix + 2] + (targets[ix + 2] - startPos[ix + 2]) * conv;
    }
    posAttr.needsUpdate = true;

    pMat.opacity = finEnv * 0.96;
    const ringIn = easeOutCubic(timeProgress(t, 155.2, 158.0));
    ring1Mat.opacity = finEnv * ringIn * 0.48;
    ring2Mat.opacity = finEnv * ringIn * 0.34;
    ring1.rotation.z = t * 0.09;
    ring2.rotation.z = -t * 0.06;

    const lockSpike = Math.exp(-Math.pow((t - 156.9) * 3.0, 2));
    return { bloomBoost: lockSpike * 0.28, flash: lockSpike * 0.1 };
  }

  return { group, update };
}
