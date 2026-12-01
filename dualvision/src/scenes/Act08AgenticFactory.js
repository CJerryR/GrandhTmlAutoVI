import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Mesh,
  MeshBasicMaterial,
  Points,
  ShaderMaterial,
  Vector3,
  createSphereGeometry,
} from "../lib/three.js";
import { TAU, createSceneRandom, easings, timeEnvelope, timeProgress } from "../math.js";

// Act 08 (140s -> 160s): DV-204K 9-Round Agentic Data Factory + Hard Negatives Inner Feedback Ring
export function createAgenticFactoryScene() {
  const group = new Group();
  const outerR = 3.25;
  const innerR = 2.05;

  const makeOrbit = (r, hex, zTilt, op) => {
    const pts = [];
    const segs = 128;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.62, Math.sin(a) * zTilt);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
    const mat = new LineBasicMaterial({ color: hex, transparent: true, opacity: op, blending: AdditiveBlending });
    return { line: new Line(geo, mat), mat };
  };

  const outerOrbit = makeOrbit(outerR, 0x38bdf8, 0.55, 0.55);
  const midOrbit = makeOrbit(outerR * 0.88, 0xff6a1a, 0.45, 0.45);
  const hardNegOrbit = makeOrbit(innerR, 0xef4444, -0.35, 0.52);
  group.add(outerOrbit.line, midOrbit.line, hardNegOrbit.line);

  // Orbiting glowing sample probe sphere racing through Rounds 1 -> 9
  const probeMat = new MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 1 });
  const probe = new Mesh(createSphereGeometry(0.18, 16, 12), probeMat);
  group.add(probe);

  // 380 dual-ring GPU streaming particles (outer: RGB/IR pairs, inner: retained Hard Negatives!)
  const rng = createSceneRandom(2049);
  const pCount = 380;
  const aAngle = new Float32Array(pCount);
  const aRad = new Float32Array(pCount);
  const aSpeed = new Float32Array(pCount);
  const aTilt = new Float32Array(pCount);
  const aCol = new Float32Array(pCount * 3);
  const dummy = new Float32Array(pCount * 3);

  for (let i = 0; i < pCount; i++) {
    aAngle[i] = rng() * TAU;
    const isHardNeg = i < 110;
    if (isHardNeg) {
      aRad[i] = innerR * rng.range(0.92, 1.08);
      aSpeed[i] = -rng.range(0.55, 0.95); // Counter-orbit feedback!
      aTilt[i] = -0.35;
      aCol[i * 3] = 0.96;
      aCol[i * 3 + 1] = 0.24;
      aCol[i * 3 + 2] = 0.28;
    } else {
      aRad[i] = outerR * rng.range(0.84, 1.06);
      aSpeed[i] = rng.range(0.35, 0.78);
      aTilt[i] = 0.52;
      const isRgb = i % 2 === 0;
      aCol[i * 3] = isRgb ? 0.22 : 1.0;
      aCol[i * 3 + 1] = isRgb ? 0.76 : 0.45;
      aCol[i * 3 + 2] = isRgb ? 0.98 : 0.14;
    }
  }

  const pGeo = new BufferGeometry();
  pGeo.setAttribute("position", new Float32BufferAttribute(dummy, 3));
  pGeo.setAttribute("aAngle", new Float32BufferAttribute(aAngle, 1));
  pGeo.setAttribute("aRad", new Float32BufferAttribute(aRad, 1));
  pGeo.setAttribute("aSpeed", new Float32BufferAttribute(aSpeed, 1));
  pGeo.setAttribute("aTilt", new Float32BufferAttribute(aTilt, 1));
  pGeo.setAttribute("aCol", new Float32BufferAttribute(aCol, 3));

  const pU = { uTime: { value: 0 }, uOpacity: { value: 0 }, uPx: { value: 1 } };
  const pMat = new ShaderMaterial({
    uniforms: pU,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aAngle, aRad, aSpeed, aTilt;
      attribute vec3 aCol;
      uniform float uTime, uPx;
      varying vec3 vCol;
      void main() {
        float a = aAngle - uTime * aSpeed;
        vec3 pos = vec3(cos(a) * aRad, sin(a) * aRad * 0.62, sin(a) * aTilt);
        vCol = aCol;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(2.2, 13.0 * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 4.2) * (1.0 - smoothstep(0.8, 1.0, d)) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol * 1.25, a);
      }
    `,
  });
  const pts = new Points(pGeo, pMat);
  pts.frustumCulled = false;
  group.add(pts);

  const stations = [
    { id: "f-gen", k: "01 CANDIDATE GEN", v: "Claude Sonnet 3.5 v2", pos: new Vector3(0, outerR * 0.68, 0.55) },
    { id: "f-clip", k: "02 IR-CLIP SCORE", v: "9 Rounds · LanguageBind", pos: new Vector3(outerR * 1.08, 0, 0) },
    { id: "f-neg", k: "03 HARD NEGATIVES", v: "Low-Score Kept as Context", pos: new Vector3(0, -innerR * 0.68, -0.35) },
    { id: "f-qa", k: "04 DV-204K QA", v: "25K Pairs · 204K [RGB/IR] QA", pos: new Vector3(-outerR * 1.08, 0, 0) },
  ];

  function update(pageT, elapsed, pixelRatio, vh) {
    const vis = timeEnvelope(pageT, 139.6, 141.4, 158.8, 160.5);
    group.visible = vis > 0.002;
    const op = easings.smooth(vis);
    if (!group.visible) return 0;

    pU.uTime.value = elapsed;
    pU.uOpacity.value = op;
    pU.uPx.value = (vh / 860) * pixelRatio;
    outerOrbit.mat.opacity = 0.55 * op;
    midOrbit.mat.opacity = 0.42 * op;
    hardNegOrbit.mat.opacity = 0.52 * op;
    probeMat.opacity = op;

    // Sample probe completes 9 accelerating laps across Act 08!
    const lapProg = timeProgress(pageT, 141.0, 158.0);
    const angle = -lapProg * TAU * 4.5 + Math.PI * 0.5;
    probe.position.set(Math.cos(angle) * outerR, Math.sin(angle) * outerR * 0.62, Math.sin(angle) * 0.55);

    return op;
  }

  return { group, stations, update };
}
