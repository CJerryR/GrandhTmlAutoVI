import * as THREE from 'three';

/**
 * Builds a stylized luminous 3D Bicycle model (hollow spoked wheels, diamond frame,
 * fork, curved handlebars, saddle) used as the concrete running example across Acts 01-05.
 * Lying flat in XY plane by default (can be rotated -PI/2 around X to sit on the XZ lattice).
 */
export function createBicycleGroup(colorHex = 0x22c55e, scale = 1.0) {
  const group = new THREE.Group();
  const mats = [];

  const tubeMat = new THREE.MeshBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mats.push(tubeMat);

  const spokeMat = new THREE.LineBasicMaterial({
    color: colorHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  mats.push(spokeMat);

  function addWheel(cx, cy, r) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(r, 0.042 * scale, 10, 44), tubeMat);
    tire.position.set(cx, cy, 0);
    group.add(tire);

    const rim = new THREE.Mesh(new THREE.TorusGeometry(r * 0.86, 0.015 * scale, 8, 36), tubeMat);
    rim.position.set(cx, cy, 0);
    group.add(rim);

    // 8 delicate spokes
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      pts.push(new THREE.Vector3(cx, cy, 0));
      pts.push(new THREE.Vector3(cx + Math.cos(a) * r * 0.9, cy + Math.sin(a) * r * 0.9, 0));
    }
    const spokes = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), spokeMat);
    group.add(spokes);
  }

  function addTube(p1, p2, radius = 0.032) {
    const curve = new THREE.LineCurve3(new THREE.Vector3(...p1), new THREE.Vector3(...p2));
    const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 8, radius * scale, 8, false), tubeMat);
    group.add(mesh);
  }

  const s = scale;
  // Rear wheel & Front wheel (hollow rings!)
  const rear = [-1.05 * s, -0.32 * s, 0];
  const front = [1.05 * s, -0.32 * s, 0];
  const crank = [-0.12 * s, -0.32 * s, 0];
  const seatTop = [-0.42 * s, 0.56 * s, 0];
  const headTop = [0.66 * s, 0.54 * s, 0];
  const barTip = [0.92 * s, 0.72 * s, 0];

  addWheel(rear[0], rear[1], 0.56 * s);
  addWheel(front[0], front[1], 0.56 * s);

  // Classic diamond frame (hollow triangles!)
  addTube(rear, crank, 0.03);
  addTube(rear, seatTop, 0.03);
  addTube(crank, seatTop, 0.034);
  addTube(crank, headTop, 0.036);
  addTube(seatTop, headTop, 0.034);
  // Fork & curved handlebars
  addTube(front, headTop, 0.034);
  addTube(headTop, [0.74 * s, 0.78 * s, 0], 0.028);
  addTube([0.74 * s, 0.78 * s, 0], barTip, 0.026);
  // Saddle
  addTube([-0.64 * s, 0.64 * s, 0], [-0.22 * s, 0.62 * s, 0], 0.042);

  function setOpacity(op) {
    tubeMat.opacity = op;
    spokeMat.opacity = op * 0.42;
  }

  function setColor(hex) {
    tubeMat.color.setHex(hex);
    spokeMat.color.setHex(hex);
  }

  return { group, setOpacity, setColor };
}
