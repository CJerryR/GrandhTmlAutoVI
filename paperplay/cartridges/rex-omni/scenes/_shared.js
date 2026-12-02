/**
 * Shared 3D geometry primitives, custom GLSL shaders, and procedural Canvas2D illustrations
 * for the Rex-Omni PaperPlay cartridge. Strictly deterministic (zero Math.random / Date.now).
 */
import {
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  ShaderMaterial,
} from '../../../toolkits/three/three.js';

export function makeQuadGeometry(w = 1, h = 1) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const positions = new Float32Array([
    -hw, -hh, 0, hw, -hh, 0, hw, hh, 0,
    -hw, -hh, 0, hw, hh, 0, -hw, hh, 0,
  ]);
  const normals = new Float32Array([
    0, 0, 1, 0, 0, 1, 0, 0, 1,
    0, 0, 1, 0, 0, 1, 0, 0, 1,
  ]);
  const uvs = new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]);
  const geo = new BufferGeometry();
  geo.setAttribute('position', new BufferAttribute(positions, 3));
  geo.setAttribute('normal', new BufferAttribute(normals, 3));
  geo.setAttribute('uv', new BufferAttribute(uvs, 2));
  return geo;
}

export function makeBoxGeometry(w = 1, h = 1, d = 1) {
  const x = w * 0.5;
  const y = h * 0.5;
  const z = d * 0.5;
  const faces = [
    { n: [0, 0, 1], v: [[-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]] },
    { n: [0, 0, -1], v: [[x, -y, -z], [-x, -y, -z], [-x, y, -z], [x, y, -z]] },
    { n: [0, 1, 0], v: [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]] },
    { n: [0, -1, 0], v: [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z]] },
    { n: [1, 0, 0], v: [[x, -y, z], [x, -y, -z], [x, y, -z], [x, y, z]] },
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

export function makeSphereGeometry(radius = 0.5, widthSeg = 18, heightSeg = 12) {
  const pos = [];
  const norm = [];
  for (let y = 0; y < heightSeg; y++) {
    const v0 = (y / heightSeg) * Math.PI;
    const v1 = ((y + 1) / heightSeg) * Math.PI;
    for (let x = 0; x < widthSeg; x++) {
      const u0 = (x / widthSeg) * Math.PI * 2;
      const u1 = ((x + 1) / widthSeg) * Math.PI * 2;
      const pt = (u, v) => [Math.sin(v) * Math.cos(u), Math.cos(v), Math.sin(v) * Math.sin(u)];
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

/* ---- Shaders ---- */
export function createHologramMaterial(hexColor = '#ff6a1a', baseAlpha = 0.72) {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: {
      uColor: { value: new Color(hexColor) },
      uOpacity: { value: baseAlpha },
      uTime: { value: 0 },
      uScanFreq: { value: 18.0 },
    },
    vertexShader: `
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormalW = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity, uTime, uScanFreq;
      varying vec3 vNormalW;
      varying vec3 vViewDir;
      varying vec3 vLocalPos;
      void main() {
        float fresnel = pow(1.0 - abs(dot(normalize(vNormalW), normalize(vViewDir))), 2.1);
        float scan = 0.78 + 0.22 * sin(vLocalPos.y * uScanFreq - uTime * 5.0);
        vec3 col = uColor * (0.45 + fresnel * 1.45) * scan;
        float alpha = clamp((0.26 + fresnel * 0.78) * uOpacity, 0.0, 1.0);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createCurlShatterMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2,
    uniforms: {
      uSweepZ: { value: -5.0 },
      uOpacity: { value: 0.0 },
      uTime: { value: 0.0 },
      uPx: { value: 1.0 },
    },
    vertexShader: `
      attribute vec3 aVel;
      attribute vec3 aColor;
      attribute float aGood;
      attribute float aSize;
      uniform float uSweepZ, uTime, uPx;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vec3 pos = position;
        float passed = clamp((uSweepZ - pos.z) * 0.85, 0.0, 2.5);
        if (aGood < 0.5 && passed > 0.0) {
          float t = passed;
          vec3 curl = vec3(
            sin(pos.y * 2.7 + uTime * 3.0),
            cos(pos.x * 2.3 - uTime * 2.5),
            sin(pos.x * 1.9 + pos.y * 1.7)
          );
          pos += (aVel * 1.8 + curl * 0.85) * t * t;
          vAlpha = clamp(1.0 - t * 0.65, 0.0, 1.0);
        } else {
          vAlpha = 0.75 + 0.25 * clamp(passed, 0.0, 1.0);
        }
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(1.5, aSize * uPx * (22.0 / max(1.0, -mv.z)));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float glow = exp(-d * d * 4.5);
        gl_FragColor = vec4(vColor * glow * 1.5, glow * vAlpha * uOpacity);
      }
    `,
  });
}

export function createLaserBeamMaterial(hexColor = '#ff6a1a') {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color(hexColor) },
    },
    vertexShader: `
      attribute float aAlong;
      varying float vAlong;
      void main() {
        vAlong = aAlong;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      varying float vAlong;
      void main() {
        float pulse = 0.65 + 0.35 * sin(vAlong * 18.0 - uTime * 12.0);
        float head = smoothstep(0.0, 0.12, vAlong) * (0.4 + 0.6 * vAlong);
        gl_FragColor = vec4(uColor * (1.2 + pulse * 0.5), head * uOpacity);
      }
    `,
  });
}

export function createGlowPointMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2,
    uniforms: {
      uOpacity: { value: 1.0 },
      uPx: { value: 1.0 },
      uTime: { value: 0.0 },
    },
    vertexShader: `
      attribute float aSize;
      attribute vec3 aColor;
      uniform float uPx, uTime;
      varying vec3 vColor;
      void main() {
        vColor = aColor;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
        float breathe = 0.92 + 0.14 * sin(uTime * 4.0 + position.x * 3.0);
        gl_PointSize = max(2.0, aSize * breathe * uPx * (24.0 / max(1.0, -mv.z)));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vColor;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float core = smoothstep(0.55, 0.0, d);
        float halo = exp(-d * d * 4.2);
        vec3 col = mix(vColor, vec3(1.0), core * 0.65);
        gl_FragColor = vec4(col * halo * 1.4, halo * uOpacity);
      }
    `,
  });
}

export function createTargetPlaneMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uScanY: { value: 0 },
      uAccent: { value: new Color('#ff6a1a') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity, uScanY;
      uniform vec3 uAccent;
      varying vec2 vUv;
      void main() {
        vec2 g10 = abs(fract(vUv * 10.0 - 0.5) - 0.5) / max(vec2(0.002), fwidth(vUv * 10.0));
        float major = 1.0 - min(min(g10.x, g10.y), 1.0);
        vec2 g50 = abs(fract(vUv * 50.0 - 0.5) - 0.5) / max(vec2(0.002), fwidth(vUv * 50.0));
        float minor = 1.0 - min(min(g50.x, g50.y), 1.0);
        float border = step(0.985, max(abs(vUv.x - 0.5) * 2.0, abs(vUv.y - 0.5) * 2.0));
        float scan = exp(-pow((vUv.y - fract(uScanY)) * 18.0, 2.0));
        vec3 base = vec3(0.05, 0.06, 0.085);
        vec3 col = base + vec3(0.18, 0.22, 0.30) * minor * 0.22 + vec3(0.32, 0.38, 0.50) * major * 0.45 + uAccent * (border * 0.85 + scan * 0.38);
        float alpha = (0.35 + major * 0.35 + border * 0.5 + scan * 0.25) * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

export function createLargeBoxWarningMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: 2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color('#ff2a4b') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float stripe = step(0.55, fract((vUv.x + vUv.y) * 14.0 - uTime * 1.8));
        float edge = step(0.96, max(abs(vUv.x - 0.5) * 2.0, abs(vUv.y - 0.5) * 2.0));
        float pulse = 0.65 + 0.35 * sin(uTime * 10.0);
        float a = (stripe * 0.14 + edge * 0.9) * pulse * uOpacity;
        gl_FragColor = vec4(uColor * (1.0 + edge * 0.8), a);
      }
    `,
  });
}

export function createGrpoSweepPlaneMaterial() {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: 2,
    side: 2,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uColor: { value: new Color('#00e5ff') },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime, uOpacity;
      uniform vec3 uColor;
      varying vec2 vUv;
      void main() {
        float core = exp(-pow((vUv.x - 0.5) * 9.0, 2.0));
        float grid = 0.5 + 0.5 * sin(vUv.y * 60.0 - uTime * 8.0);
        float a = core * (0.55 + 0.45 * grid) * uOpacity;
        gl_FragColor = vec4(uColor * 1.8, a);
      }
    `,
  });
}

/* ---- Procedural High-DPI Illustrated CanvasTextures ---- */
function makeCanvas(w = 1024, h = 640) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#111620';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  return { c, ctx };
}

function drawRulers(ctx, w = 1024, h = 640, accent = '#ff6a1a') {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.88)';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillRect(0, 0, 34, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(34, 28); ctx.lineTo(w, 28);
  ctx.moveTo(34, 28); ctx.lineTo(34, h);
  ctx.stroke();
  ctx.fillStyle = '#9aa6b8';
  ctx.font = '600 11px Menlo, monospace';
  for (let i = 0; i <= 10; i++) {
    const val = i === 10 ? 999 : i * 100;
    const x = 34 + (i / 10) * (w - 50);
    ctx.fillText(String(val), x - 8, 18);
    const y = 28 + (i / 10) * (h - 42);
    ctx.fillText(String(val), 4, y + 4);
  }
}

export function makeAppleTableTexture() {
  const { c, ctx } = makeCanvas();
  const grad = ctx.createLinearGradient(0, 120, 0, 640);
  grad.addColorStop(0, '#1c2230');
  grad.addColorStop(1, '#12161f');
  ctx.fillStyle = grad;
  ctx.fillRect(40, 60, 944, 540);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeRect(40, 60, 944, 540);
  const apples = [
    { x: 185, y: 230, red: false }, { x: 395, y: 215, red: true },
    { x: 615, y: 235, red: false }, { x: 825, y: 220, red: false },
    { x: 215, y: 445, red: true }, { x: 435, y: 455, red: false },
    { x: 650, y: 435, red: true }, { x: 845, y: 455, red: false },
  ];
  apples.forEach((a) => {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 52, 54, 16, 0, 0, Math.PI * 2); ctx.fill();
    const rg = ctx.createRadialGradient(a.x - 16, a.y - 16, 8, a.x, a.y, 56);
    if (a.red) {
      rg.addColorStop(0, '#ff7a8a'); rg.addColorStop(0.55, '#e11d48'); rg.addColorStop(1, '#7f1d1d');
    } else {
      rg.addColorStop(0, '#86efac'); rg.addColorStop(0.55, '#16a34a'); rg.addColorStop(1, '#14532d');
    }
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(a.x, a.y, 50, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 46); ctx.quadraticCurveTo(a.x + 6, a.y - 68, a.x + 14, a.y - 70); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.ellipse(a.x + 18, a.y - 56, 15, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  });
  drawRulers(ctx);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function makeNextPointStageTexture(mode = 'point') {
  const { c, ctx } = makeCanvas();
  if (mode === 'point') {
    ctx.fillStyle = '#181e2c'; ctx.fillRect(80, 70, 864, 510);
    ctx.fillStyle = '#232c40'; ctx.fillRect(80, 70, 864, 48);
    const btns = [
      { x: 160, y: 190, w: 180, h: 54, label: 'DEPLOY' },
      { x: 420, y: 310, w: 200, h: 58, label: 'SUBMIT' },
      { x: 700, y: 440, w: 170, h: 52, label: 'EXPORT' },
    ];
    btns.forEach((b) => {
      ctx.fillStyle = '#2a354d'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 20px Menlo, monospace';
      ctx.fillText(b.label, b.x + 42, b.y + 34);
    });
  } else if (mode === 'vp') {
    [180, 355, 530, 705, 860].forEach((x, idx) => {
      const y = idx % 2 === 0 ? 250 : 410;
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x - 36, y - 42, 72, 84);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(x + 36, y, 22, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
      ctx.fillStyle = '#78350f'; ctx.fillRect(x - 30, y - 34, 60, 14);
    });
  } else if (mode === 'ocr') {
    ctx.save();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(512, 560, 360, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    ctx.fillStyle = '#e879f9'; ctx.font = '800 54px -apple-system, sans-serif';
    const word = 'OPEN CAFE';
    for (let i = 0; i < word.length; i++) {
      const ang = -0.52 + (i / (word.length - 1)) * 1.04;
      ctx.save();
      ctx.translate(512 + Math.sin(ang) * 320, 560 - Math.cos(ang) * 320);
      ctx.rotate(ang);
      ctx.fillText(word[i], -18, 0);
      ctx.restore();
    }
    ctx.restore();
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(512, 165, 42, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 34; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(512, 220); ctx.lineTo(512, 370);
    ctx.moveTo(512, 240); ctx.lineTo(410, 300); ctx.lineTo(360, 370);
    ctx.moveTo(512, 240); ctx.lineTo(620, 290); ctx.lineTo(670, 240);
    ctx.moveTo(512, 370); ctx.lineTo(435, 470); ctx.lineTo(395, 560);
    ctx.moveTo(512, 370); ctx.lineTo(595, 465); ctx.lineTo(645, 555);
    ctx.stroke();
  }
  drawRulers(ctx);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function makeDataEngineTexture(engine = 'lemons') {
  const { c, ctx } = makeCanvas();
  if (engine === 'lemons') {
    ctx.fillStyle = '#29221a'; ctx.fillRect(90, 90, 844, 460);
    const pts = [
      { x: 250, y: 240, g: true }, { x: 470, y: 230, g: false }, { x: 720, y: 245, g: false },
      { x: 310, y: 420, g: false }, { x: 560, y: 430, g: true }, { x: 780, y: 410, g: false },
    ];
    pts.forEach((p) => {
      ctx.fillStyle = p.g ? '#22c55e' : '#facc15';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 64, 42, 0.25, 0, Math.PI * 2); ctx.fill();
    });
  } else if (engine === 'referring') {
    [200, 360, 520, 680, 840].forEach((x, idx) => {
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(x, 210, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = idx === 2 ? '#facc15' : '#334155';
      ctx.fillRect(x - 42, 250, 84, 150);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x - 32, 400, 26, 130); ctx.fillRect(x + 6, 400, 26, 130);
    });
  } else {
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 54; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(260, 440); ctx.quadraticCurveTo(360, 150, 740, 220); ctx.stroke();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 18;
    ctx.beginPath(); ctx.moveTo(270, 430); ctx.quadraticCurveTo(365, 165, 725, 225); ctx.stroke();
  }
  drawRulers(ctx, 1024, 640, engine === 'lemons' ? '#ff6a1a' : engine === 'referring' ? '#00e5ff' : '#22c55e');
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function makeParkingLotTexture() {
  const { c, ctx } = makeCanvas();
  ctx.fillStyle = '#181c24'; ctx.fillRect(36, 30, 986, 608);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
  for (let r = 0; r < 5; r++) {
    const y = 105 + r * 108;
    ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(960, y); ctx.stroke();
  }
  const palette = ['#64748b', '#94a3b8', '#475569', '#cbd5e1', '#e2e8f0', '#3b82f6', '#ef4444'];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 10; col++) {
      const x = 92 + col * 88 + ((row * 7 + col * 13) % 9 - 4);
      const y = 78 + row * 94 + ((row * 11 + col * 5) % 7 - 3);
      ctx.fillStyle = palette[(row * 10 + col) % palette.length];
      ctx.fillRect(x - 22, y - 12, 44, 24);
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 8, y - 9, 16, 18);
    }
  }
  drawRulers(ctx, 1024, 640, '#ff2a4b');
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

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
