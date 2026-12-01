import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  Points,
  ShaderMaterial,
  Vector3,
} from "../lib/three.js";
import { createSceneRandom, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Act 05 (75s -> 98s): Macro Mechanical Dissection of Eq.(3) Localized Cross-Attention
// 1. Fogged RGB Query Cube z_u^RGB emits q_u probe
// 2. Locks onto 3x3 local IR neighborhood N_r(u) below (K_u, V_u)
// 3. Dot-product rays raise 3D Softmax Weight Pillars (alpha_u) on the 3 hot pedestrian blocks
// 4. Thermal energy particles stream along a curved Residual conduit into the RGB cube, restoring crystal clarity!
export function createMicroXAttnScene() {
  const group = new Group();

  const shared = { uOpacity: { value: 0 }, uTime: { value: 0 } };

  // --- 1. Giant Central RGB Query Crystal Cube (y = +1.8) ---
  const qCubeU = {
    ...shared,
    uFused: { value: 0 },
    uProbe: { value: 0 },
  };
  const qCubeMat = new ShaderMaterial({
    uniforms: qCubeU,
    transparent: true,
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vLocal;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vLocal = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity, uFused, uProbe, uTime;
      varying vec3 vNormal;
      varying vec3 vLocal;
      void main() {
        vec3 L = normalize(vec3(0.4, 0.8, 0.6));
        float ndl = max(0.3, dot(vNormal, L));
        float edge = smoothstep(0.42, 0.52, max(max(abs(vLocal.x), abs(vLocal.y)), abs(vLocal.z)));
        vec3 foggy = vec3(0.46, 0.52, 0.60);
        vec3 cyan  = vec3(0.22, 0.78, 0.98);
        vec3 teal  = vec3(0.18, 0.96, 0.84);
        vec3 col = mix(foggy, cyan, uProbe * 0.65);
        col = mix(col, teal, uFused);
        col = col * ndl + mix(cyan, teal, uFused) * edge * (0.65 + 0.35 * sin(uTime * 3.0));
        gl_FragColor = vec4(col, (0.78 + 0.18 * edge) * uOpacity);
      }
    `,
  });
  const qCube = new Mesh(new BoxGeometry(1.1, 1.1, 1.1), qCubeMat);
  qCube.position.set(0, 1.85, 0);
  group.add(qCube);

  // --- 2. 3x3 Local IR Neighborhood Grid N_r(u) below (y = -1.65) ---
  // Softmax attention weights alpha_u for the 9 neighbors (center + 2 adjacent hot pedestrian blocks dominate!)
  const weights = [0.02, 0.03, 0.02, 0.04, 0.44, 0.28, 0.02, 0.13, 0.02];
  const irBlocks = [];
  const pillars = [];
  const cellSpan = 1.25;

  const blockGeo = new BoxGeometry(0.92, 0.32, 0.92);
  const pillarGeo = new BoxGeometry(0.42, 1.0, 0.42);
  const rayPts = [];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const idx = row * 3 + col;
      const w = weights[idx];
      const bx = (col - 1) * cellSpan;
      const bz = (row - 1) * cellSpan;
      const isHot = w > 0.1;

      const bMat = new ShaderMaterial({
        uniforms: {
          ...shared,
          uCol: { value: new Color(isHot ? "#ff6a1a" : "#281b35") },
          uHot: { value: w * 2.1 },
          uLock: { value: 0 },
        },
        transparent: true,
        vertexShader: `
          varying vec3 vN;
          void main() { vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform vec3 uCol;
          uniform float uHot, uLock, uOpacity;
          varying vec3 vN;
          void main() {
            float ndl = max(0.35, dot(vN, normalize(vec3(0.3, 0.9, 0.5))));
            vec3 c = uCol * ndl + vec3(1.0, 0.85, 0.45) * uHot * uLock * 0.55;
            gl_FragColor = vec4(c, (0.72 + 0.25 * uHot) * uOpacity);
          }
        `,
      });
      const bMesh = new Mesh(blockGeo, bMat);
      bMesh.position.set(bx, -1.65, bz);
      group.add(bMesh);
      irBlocks.push({ mesh: bMesh, mat: bMat, w, x: bx, z: bz });

      // 3D Softmax Weight Pillar rising out of each IR block
      const pMat = new ShaderMaterial({
        uniforms: {
          ...shared,
          uCol: { value: new Color(isHot ? "#ffd166" : "#475569") },
          uBoost: { value: isHot ? 1.0 : 0.25 },
        },
        transparent: true,
        blending: AdditiveBlending,
        depthWrite: false,
        vertexShader: `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
        `,
        fragmentShader: `
          uniform vec3 uCol;
          uniform float uBoost, uOpacity;
          varying vec2 vUv;
          void main() {
            float a = (0.28 + 0.62 * vUv.y) * uBoost * uOpacity;
            gl_FragColor = vec4(uCol * 1.15, a);
          }
        `,
      });
      const pMesh = new Mesh(pillarGeo, pMat);
      pMesh.position.set(bx, -1.45, bz);
      pMesh.scale.y = 0.01;
      group.add(pMesh);
      pillars.push({ mesh: pMesh, w, x: bx, z: bz });

      // Dot-product probe ray from q_u down to IR block
      rayPts.push(0, 1.3, 0, bx, -1.45, bz);
    }
  }

  // --- 3. Query Probe Rays (q_u -> K_u) ---
  const rayGeo = new BufferGeometry();
  rayGeo.setAttribute("position", new Float32BufferAttribute(rayPts, 3));
  const rayMat = new LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
  });
  group.add(new LineSegments(rayGeo, rayMat));

  // --- 4. Curved 3D Residual Conduit Pipe & 140 Streaming Thermal Particles ---
  const arcPts = [];
  const arcSegs = 48;
  const sampleArc = (u) => {
    // Cubic Bezier from hot IR center (0, -1.1, 0) out right (+2.3, 0.2, 0.4) into RGB Query Cube (0.55, 1.85, 0)
    const p0 = new Vector3(0.0, -1.1, 0.0);
    const p1 = new Vector3(2.4, -0.6, 0.5);
    const p2 = new Vector3(2.4, 1.7, 0.5);
    const p3 = new Vector3(0.58, 1.85, 0.0);
    const inv = 1 - u;
    return new Vector3()
      .addScaledVector(p0, inv ** 3)
      .addScaledVector(p1, 3 * inv ** 2 * u)
      .addScaledVector(p2, 3 * inv * u ** 2)
      .addScaledVector(p3, u ** 3);
  };
  for (let i = 0; i <= arcSegs; i++) {
    const pt = sampleArc(i / arcSegs);
    arcPts.push(pt.x, pt.y, pt.z);
  }
  const arcGeo = new BufferGeometry();
  arcGeo.setAttribute("position", new Float32BufferAttribute(arcPts, 3));
  const arcMat = new LineBasicMaterial({
    color: 0x2dd4bf,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
  });
  group.add(new Line(arcGeo, arcMat));

  // Streaming thermal energy particles along the residual arc
  const rng = createSceneRandom(303);
  const pCount = 140;
  const pPhase = new Float32Array(pCount);
  const pJitter = new Float32Array(pCount * 3);
  const dummy = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    pPhase[i] = rng();
    pJitter[i * 3] = (rng() - 0.5) * 0.22;
    pJitter[i * 3 + 1] = (rng() - 0.5) * 0.22;
    pJitter[i * 3 + 2] = (rng() - 0.5) * 0.22;
  }
  const flowGeo = new BufferGeometry();
  flowGeo.setAttribute("position", new Float32BufferAttribute(dummy, 3));
  flowGeo.setAttribute("aPhase", new Float32BufferAttribute(pPhase, 1));
  flowGeo.setAttribute("aJitter", new Float32BufferAttribute(pJitter, 3));
  const flowU = { uOpacity: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } };
  const flowMat = new ShaderMaterial({
    uniforms: flowU,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aPhase;
      attribute vec3 aJitter;
      uniform float uTime, uPx;
      varying float vU;
      void main() {
        float u = fract(aPhase + uTime * 0.52);
        vU = u;
        float inv = 1.0 - u;
        vec3 p0 = vec3(0.0, -1.1, 0.0);
        vec3 p1 = vec3(2.4, -0.6, 0.5);
        vec3 p2 = vec3(2.4, 1.7, 0.5);
        vec3 p3 = vec3(0.58, 1.85, 0.0);
        vec3 p = p0*inv*inv*inv + p1*3.0*inv*inv*u + p2*3.0*inv*u*u + p3*u*u*u + aJitter * sin(u * 3.14159);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(2.5, 16.0 * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying float vU;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.8, 1.0, d)) * uOpacity;
        if (a < 0.01) discard;
        vec3 c = mix(vec3(1.0, 0.48, 0.14), vec3(0.18, 0.96, 0.85), vU);
        gl_FragColor = vec4(c * 1.3, a);
      }
    `,
  });
  const flowParticles = new Points(flowGeo, flowMat);
  flowParticles.frustumCulled = false;
  group.add(flowParticles);

  // 3D anchor labels for DOM projection
  const anchors = [
    { id: "m-q", k: "QUERY q_u", v: "z_u^RGB W_Q", pos: new Vector3(-1.35, 2.05, 0) },
    { id: "m-kv", k: "LOCAL N_r(u)", v: "3×3 IR Keys & Values", pos: new Vector3(-2.15, -1.65, 0) },
    { id: "m-alpha", k: "SOFTMAX α_u", v: "Hot Target: 0.44 / 0.28", pos: new Vector3(0.0, -0.15, 1.45) },
    { id: "m-res", k: "RESIDUAL +", v: "z_u + (α_u V_u) W_O", pos: new Vector3(2.45, 0.6, 0.4) },
  ];

  function update(pageT, elapsed, pixelRatio, vh) {
    const vis = timeEnvelope(pageT, 74.6, 76.4, 98.6, 100.2);
    group.visible = vis > 0.002;
    const op = easings.smooth(vis);
    if (!group.visible) return 0;

    shared.uOpacity.value = op;
    shared.uTime.value = elapsed;

    // Gentle rotation of query cube
    qCube.rotation.y = elapsed * 0.35;

    // 4 sub-steps inside Act 05 (75 -> 98s):
    // 1. 76-81s: Query probe activates
    const probeP = easings.out3(timeProgress(pageT, 76.5, 80.5));
    // 2. 80-85s: Dot-product rays fire down to 3x3 IR neighborhood
    const rayP = easings.inOut2(timeProgress(pageT, 79.8, 83.2));
    // 3. 83-89s: 3D Softmax weight pillars rise
    const pillarP = easings.out3(timeProgress(pageT, 83.0, 87.5));
    // 4. 88.5-96s: Residual conduit thermal flow merges into RGB cube -> restored!
    const flowP = easings.inOut2(timeProgress(pageT, 88.2, 91.5));
    const fusedP = easings.smooth(timeProgress(pageT, 90.8, 95.2));

    qCubeU.uProbe.value = probeP;
    qCubeU.uFused.value = fusedP;
    rayMat.opacity = rayP * 0.65 * op;

    for (const b of irBlocks) b.mat.uniforms.uLock.value = rayP;
    for (const p of pillars) {
      const h = Math.max(0.02, p.w * 4.4 * pillarP);
      p.mesh.scale.y = h;
      p.mesh.position.y = -1.48 + h / 2;
    }

    arcMat.opacity = flowP * 0.72 * op;
    flowU.uOpacity.value = flowP * op;
    flowU.uTime.value = elapsed;
    flowU.uPx.value = (vh / 860) * pixelRatio;

    return op;
  }

  return { group, anchors, update };
}
