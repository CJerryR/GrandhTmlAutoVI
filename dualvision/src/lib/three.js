// Clean named wrapper around the bundled Three.js + EffectComposer + Postprocessing vendor module
export {
  Box3,
  BufferAttribute,
  BufferGeometry,
  Camera,
  CanvasTexture,
  Color,
  DataTexture,
  Euler,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Material,
  Matrix3,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Object3D,
  OrthographicCamera,
  Pass,
  PerspectiveCamera,
  Plane,
  Points,
  PointsMaterial,
  Quaternion,
  RawShaderMaterial,
  RenderPass,
  RenderTarget,
  Scene,
  ShaderMaterial,
  Sphere,
  Texture,
  Vector2,
  Vector3,
  Vector4,
  WebGLRenderTarget,
  WebGLRenderer,
  Vm as EffectComposer,
  Wm as UnrealBloomPass,
  Rm as ShaderPass,
  dd as Clock,
  $l as PlaneGeometry,
  Ql as BoxGeometry,
  Lc as Float32BufferAttribute,
  so as DynamicDrawUsage,
  Yi as HalfFloatType,
  no as SRGBColorSpace,
  qo as MathUtils,
  Ni as RepeatWrapping,
  Fi as ClampToEdgeWrapping,
  ns as ColorManagement,
} from "../../vendor/three-and-postprocessing.js";

import { BufferGeometry, Lc as F32 } from "../../vendor/three-and-postprocessing.js";

export const AdditiveBlending = 2;
export const NormalBlending = 1;
export const DoubleSide = 2;
export const ACESFilmicToneMapping = 4;

// Procedural 3D Cylinder / Frustum / Cone geometry (zero external dependency)
export function createFrustumGeometry(rTop, rBot, height, segs = 20, openEnded = false) {
  const pos = [];
  const norm = [];
  const uvs = [];
  const idx = [];
  const halfH = height / 2;

  for (let yIdx = 0; yIdx <= 1; yIdx++) {
    const v = yIdx;
    const y = yIdx === 0 ? halfH : -halfH;
    const r = yIdx === 0 ? rTop : rBot;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      pos.push(ca * r, y, sa * r);
      norm.push(ca, 0, sa);
      uvs.push(u, 1 - v);
    }
  }
  const stride = segs + 1;
  for (let i = 0; i < segs; i++) {
    const a = i;
    const b = i + stride;
    const c = i + stride + 1;
    const d = i + 1;
    idx.push(a, b, d, b, c, d);
  }
  if (!openEnded) {
    // Top cap
    if (rTop > 0.0001) {
      const cIdx = pos.length / 3;
      pos.push(0, halfH, 0);
      norm.push(0, 1, 0);
      uvs.push(0.5, 0.5);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pos.push(Math.cos(a) * rTop, halfH, Math.sin(a) * rTop);
        norm.push(0, 1, 0);
        uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
      }
      for (let i = 0; i < segs; i++) idx.push(cIdx, cIdx + 1 + i + 1, cIdx + 1 + i);
    }
    // Bottom cap
    if (rBot > 0.0001) {
      const cIdx = pos.length / 3;
      pos.push(0, -halfH, 0);
      norm.push(0, -1, 0);
      uvs.push(0.5, 0.5);
      for (let i = 0; i <= segs; i++) {
        const a = (i / segs) * Math.PI * 2;
        pos.push(Math.cos(a) * rBot, -halfH, Math.sin(a) * rBot);
        norm.push(0, -1, 0);
        uvs.push(0.5 + 0.5 * Math.cos(a), 0.5 + 0.5 * Math.sin(a));
      }
      for (let i = 0; i < segs; i++) idx.push(cIdx, cIdx + 1 + i, cIdx + 1 + i + 1);
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new F32(pos, 3));
  geo.setAttribute("normal", new F32(norm, 3));
  geo.setAttribute("uv", new F32(uvs, 2));
  geo.setIndex(idx);
  return geo;
}

// Procedural 3D Sphere geometry
export function createSphereGeometry(radius = 1, wSegs = 18, hSegs = 12) {
  const pos = [];
  const norm = [];
  const uvs = [];
  const idx = [];
  for (let y = 0; y <= hSegs; y++) {
    const v = y / hSegs;
    const phi = v * Math.PI;
    for (let x = 0; x <= wSegs; x++) {
      const u = x / wSegs;
      const theta = u * Math.PI * 2;
      const nx = -Math.cos(theta) * Math.sin(phi);
      const ny = Math.cos(phi);
      const nz = Math.sin(theta) * Math.sin(phi);
      pos.push(nx * radius, ny * radius, nz * radius);
      norm.push(nx, ny, nz);
      uvs.push(u, 1 - v);
    }
  }
  const stride = wSegs + 1;
  for (let y = 0; y < hSegs; y++) {
    for (let x = 0; x < wSegs; x++) {
      const a = y * stride + x;
      const b = a + stride;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute("position", new F32(pos, 3));
  geo.setAttribute("normal", new F32(norm, 3));
  geo.setAttribute("uv", new F32(uvs, 2));
  geo.setIndex(idx);
  return geo;
}
