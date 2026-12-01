/**
 * Pure BufferGeometry 3D Primitive & High-DPI Canvas Texture Builders.
 * Uses only verified named exports from vendor/three-and-postprocessing.js.
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
} from '../../vendor/three-and-postprocessing.js';

export function makeQuadGeometry(w = 1, h = 1) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const positions = new Float32Array([
    -hw, -hh, 0,  hw, -hh, 0,  hw,  hh, 0,
    -hw, -hh, 0,  hw,  hh, 0, -hw,  hh, 0,
  ]);
  const normals = new Float32Array([
    0, 0, 1,  0, 0, 1,  0, 0, 1,
    0, 0, 1,  0, 0, 1,  0, 0, 1,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  geo.setAttribute('normal', new BufferAttribute(normals, 3));
  geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  return geo;
}

/**
 * 3D Box / Bar geometry with normals (for 3D loss bars, tables, token chips, factory modules).
 */
export function makeBoxGeometry(w = 1, h = 1, d = 1) {
  const x = w * 0.5;
  const y = h * 0.5;
  const z = d * 0.5;
  const faces = [
    // Front (+z)
    { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    // Back (-z)
    { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
    // Top (+y)
    { n: [0, 1, 0], v: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] },
    // Bottom (-y)
    { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] },
    // Right (+x)
    { n: [1, 0, 0], v: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
    // Left (-x)
    { n: [-1, 0, 0], v: [[-x, -y, -z], [-x, -y, z], [-x, y, z], [-x, y, -z]] },
  ];
  const pos = [];
  const norm = [];
  for (const f of faces) {
    const [a, b, c, dd] = f.v;
    [a, b, c, a, c, dd].forEach((p) => {
      pos.push(p[0], p[1], p[2]);
      norm.push(f.n[0], f.n[1], f.n[2]);
    });
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(norm), 3));
  return geo;
}

/**
 * 3D UV Sphere with normals (for 3D apples, glowing nodes, SAM mask blobs).
 */
export function makeSphereGeometry(radius = 0.5, widthSeg = 18, heightSeg = 12) {
  const pos = [];
  const norm = [];
  for (let y = 0; y < heightSeg; y++) {
    const v0 = (y / heightSeg) * Math.PI;
    const v1 = ((y + 1) / heightSeg) * Math.PI;
    for (let x = 0; x < widthSeg; x++) {
      const u0 = (x / widthSeg) * Math.PI * 2;
      const u1 = ((x + 1) / widthSeg) * Math.PI * 2;
      const pt = (u, v) => [
        Math.sin(v) * Math.cos(u),
        Math.cos(v),
        Math.sin(v) * Math.sin(u),
      ];
      const a = pt(u0, v0);
      const b = pt(u1, v0);
      const c = pt(u1, v1);
      const d = pt(u0, v1);
      [a, c, b, a, d, c].forEach((n) => {
        pos.push(n[0] * radius, n[1] * radius, n[2] * radius);
        norm.push(n[0], n[1], n[2]);
      });
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  geo.setAttribute('normal', new BufferAttribute(new Float32Array(norm), 3));
  return geo;
}

export function makeRectWireGeometry(x0, y0, x1, y1, z = 0) {
  const positions = new Float32Array([
    x0, y0, z, x1, y0, z,
    x1, y0, z, x1, y1, z,
    x1, y1, z, x0, y1, z,
    x0, y1, z, x0, y0, z,
  ]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  return geo;
}

export function makeMultiRectGeometry(rects, z = 0) {
  const arr = new Float32Array(rects.length * 8 * 3);
  let idx = 0;
  for (let i = 0; i < rects.length; i++) {
    const [x0, y0, x1, y1] = rects[i];
    const pts = [
      x0, y0, z, x1, y0, z,
      x1, y0, z, x1, y1, z,
      x1, y1, z, x0, y1, z,
      x0, y1, z, x0, y0, z,
    ];
    for (let j = 0; j < pts.length; j++) arr[idx++] = pts[j];
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(arr, 3));
  return geo;
}

export function makeCircleRingGeometry(radius = 1, segments = 48, z = 0) {
  const arr = new Float32Array(segments * 2 * 3);
  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const o = i * 6;
    arr[o] = Math.cos(a0) * radius;
    arr[o + 1] = Math.sin(a0) * radius;
    arr[o + 2] = z;
    arr[o + 3] = Math.cos(a1) * radius;
    arr[o + 4] = Math.sin(a1) * radius;
    arr[o + 5] = z;
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(arr, 3));
  return geo;
}

/**
 * High-DPI CanvasTexture for Act 08 Living Holographic Stages (minimal text, bold visual icon + big metric).
 */
export function makeStageCardTexture({ tag, title, metric, sub, accent = '#ff6a1a' }) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#0c0f15';
  ctx.fillRect(0, 0, c.width, c.height);

  ctx.strokeStyle = 'rgba(238,242,248,0.06)';
  ctx.lineWidth = 1;
  for (let x = 32; x < c.width; x += 32) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, c.height); ctx.stroke();
  }
  for (let y = 32; y < c.height; y += 32) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(c.width, y); ctx.stroke();
  }

  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, c.width - 8, c.height - 8);
  ctx.fillStyle = accent;
  ctx.fillRect(4, 4, c.width - 8, 7);

  ctx.fillStyle = accent;
  ctx.font = '700 17px Menlo, Monaco, monospace';
  ctx.fillText(tag, 26, 46);

  ctx.fillStyle = '#f5f8fd';
  ctx.font = '700 28px -apple-system, BlinkMacSystemFont, sans-serif';
  ctx.fillText(title, 26, 90);

  ctx.fillStyle = accent;
  ctx.font = '800 62px Menlo, Monaco, monospace';
  ctx.fillText(metric, 26, 190);

  ctx.fillStyle = '#9aa6b8';
  ctx.font = '500 19px Menlo, Monaco, monospace';
  ctx.fillText(sub, 26, 250);

  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
