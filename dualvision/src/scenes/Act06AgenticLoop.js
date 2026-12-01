import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  Points,
  ShaderMaterial,
  Vector3,
} from "../lib/three.js";
import { TAU, createSceneRandom, easings, timeEnvelope } from "../math.js";

// Act 06: DV-204K Agentic Data Loop (25K HDRT+LLVIP pairs -> 9-round IR-CLIP scoring w/ Hard Negatives -> 204K Modality QA)
export function createAgenticLoopScene() {
  const group = new Group();
  const radius = 3.1;

  // Dual concentric glowing orbital rings
  const makeRing = (r, colorHex, opacity) => {
    const pts = [];
    const segs = 128;
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * TAU;
      pts.push(Math.cos(a) * r, Math.sin(a) * r * 0.62, Math.sin(a) * 0.55);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
    const mat = new LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity,
      blending: AdditiveBlending,
    });
    return { line: new Line(geo, mat), mat };
  };

  const outerRing = makeRing(radius, 0xff6a1a, 0.55);
  const innerRing = makeRing(radius * 0.78, 0x38bdf8, 0.45);
  group.add(outerRing.line, innerRing.line);

  // Orbiting dual-modality data particles (RGB cyan + IR amber + Hard Negative crimson)
  const rng = createSceneRandom(204);
  const pCount = 320;
  const angles = new Float32Array(pCount);
  const radii = new Float32Array(pCount);
  const speeds = new Float32Array(pCount);
  const colors = new Float32Array(pCount * 3);
  const dummyPos = new Float32Array(pCount * 3);

  for (let i = 0; i < pCount; i++) {
    angles[i] = rng() * TAU;
    radii[i] = radius * rng.range(0.74, 1.05);
    speeds[i] = rng.range(0.32, 0.72);
    const kind = rng();
    if (kind < 0.44) {
      // RGB cyan
      colors[i * 3] = 0.22;
      colors[i * 3 + 1] = 0.74;
      colors[i * 3 + 2] = 0.97;
    } else if (kind < 0.86) {
      // IR amber
      colors[i * 3] = 1.0;
      colors[i * 3 + 1] = 0.45;
      colors[i * 3 + 2] = 0.14;
    } else {
      // Hard negative red
      colors[i * 3] = 0.96;
      colors[i * 3 + 1] = 0.26;
      colors[i * 3 + 2] = 0.3;
    }
  }

  const pGeo = new BufferGeometry();
  pGeo.setAttribute("position", new Float32BufferAttribute(dummyPos, 3));
  pGeo.setAttribute("aAngle", new Float32BufferAttribute(angles, 1));
  pGeo.setAttribute("aRad", new Float32BufferAttribute(radii, 1));
  pGeo.setAttribute("aSpeed", new Float32BufferAttribute(speeds, 1));
  pGeo.setAttribute("aColor", new Float32BufferAttribute(colors, 3));

  const pUniforms = {
    uTime: { value: 0 },
    uOpacity: { value: 0 },
    uPx: { value: 1 },
  };

  const pMat = new ShaderMaterial({
    uniforms: pUniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aAngle, aRad, aSpeed;
      attribute vec3 aColor;
      uniform float uTime, uPx;
      varying vec3 vCol;
      void main() {
        float a = aAngle - uTime * aSpeed;
        vec3 pos = vec3(cos(a) * aRad, sin(a) * aRad * 0.62, sin(a) * 0.55);
        vCol = aColor;
        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(2.0, 12.0 * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 4.5) * (1.0 - smoothstep(0.8, 1.0, d)) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol * 1.2, a);
      }
    `,
  });

  const particles = new Points(pGeo, pMat);
  particles.frustumCulled = false;
  group.add(particles);

  // 4 station 3D anchor coordinates for projected crisp DOM badges
  const stations = [
    { id: "gen", label: "01 CANDIDATE GEN", sub: "Claude Sonnet 3.5 v2", pos: new Vector3(0, radius * 0.66, 0.55) },
    { id: "score", label: "02 IR-CLIP SCORE", sub: "9 Rounds · LanguageBind", pos: new Vector3(radius * 1.05, 0, 0) },
    { id: "hardneg", label: "03 HARD NEGATIVES", sub: "Retained Low-Score Feedback", pos: new Vector3(0, -radius * 0.66, -0.55) },
    { id: "qa", label: "04 DV-204K QA", sub: "25K Pairs · 204K Modality QA", pos: new Vector3(-radius * 1.05, 0, 0) },
  ];

  function update(pageT, elapsed, pixelRatio, vh) {
    const vis = timeEnvelope(pageT, 59.2, 61.0, 70.0, 71.5);
    group.visible = vis > 0.002;
    const op = easings.smooth(vis);
    pUniforms.uOpacity.value = op;
    pUniforms.uTime.value = elapsed;
    pUniforms.uPx.value = (vh / 860) * pixelRatio;
    outerRing.mat.opacity = 0.55 * op;
    innerRing.mat.opacity = 0.42 * op;
    return op;
  }

  return { group, stations, update };
}
