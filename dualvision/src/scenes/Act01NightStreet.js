import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
  createFrustumGeometry,
  createSphereGeometry,
} from "../lib/three.js";
import { createSceneRandom, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Acts 01 & 02: Vivid 3D Urban Night Street + Glowing Architectural Wireframes + Volumetric Fog + Z-Axis Thermal Scan Plane
export function createNightStreetScene() {
  const group = new Group();

  const shared = {
    uDarkness: { value: 0 },
    uFog: { value: 0 },
    uScanZ: { value: -16.0 },
    uScanActive: { value: 0 },
    uOpacity: { value: 1 },
    uTime: { value: 0 },
  };

  function makeDualMaterial(rgbHex, heatLevel, emissiveBoost = 0.0) {
    const rgb = new Color(rgbHex);
    return new ShaderMaterial({
      uniforms: {
        ...shared,
        uRgb: { value: rgb },
        uHeat: { value: heatLevel },
        uEmissive: { value: emissiveBoost },
      },
      transparent: true,
      side: DoubleSide,
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uRgb;
        uniform float uHeat, uEmissive;
        uniform float uDarkness, uFog, uScanZ, uScanActive, uOpacity, uTime;
        varying vec3 vWorldPos;
        varying vec3 vNormal;

        vec3 ironbow(float h) {
          vec3 cold = vec3(0.08, 0.07, 0.22);
          vec3 mid  = vec3(0.55, 0.14, 0.42);
          vec3 warm = vec3(1.00, 0.46, 0.12);
          vec3 hot  = vec3(1.00, 0.95, 0.68);
          vec3 c = mix(cold, mid, smoothstep(0.0, 0.35, h));
          c = mix(c, warm, smoothstep(0.32, 0.72, h));
          c = mix(c, hot, smoothstep(0.70, 1.0, h));
          return c;
        }

        void main() {
          vec3 L = normalize(vec3(0.35, 0.85, 0.55));
          float ndl = max(0.38, dot(vNormal, L));
          float rim = pow(max(0.0001, 1.0 - abs(dot(vNormal, vec3(0.0, 0.0, 1.0)))), 1.8);

          // Vivid RGB Branch (ambient dims during darkness, while emissive lamps/windows & luminous fog stay clearly visible!)
          vec3 baseLit = uRgb * ndl + vec3(0.24, 0.54, 0.88) * rim * 0.35;
          vec3 rgbCol = baseLit * mix(1.0, 0.28, uDarkness) + uRgb * uEmissive;

          // Luminous volumetric fog veil (clearly visible silver-blue mist swallowing silhouettes!)
          float depthFog = clamp((7.0 - vWorldPos.z) / 18.0, 0.0, 1.0);
          vec3 fogCol = vec3(0.58, 0.65, 0.74);
          rgbCol = mix(rgbCol, fogCol, uFog * (0.48 + 0.44 * depthFog));

          // Thermal IR Branch (cuts straight through fog & darkness; blazing heat signatures, zero visible color!)
          float h = clamp(uHeat + rim * 0.22 * uHeat, 0.0, 1.0);
          vec3 irCol = ironbow(h) * (0.78 + 0.45 * ndl + 0.65 * rim * uHeat);

          // Z-axis scanning wall (strictly edge0 < edge1 for Apple Metal WebGL2!)
          // Sweeps near (z=+4.2) -> far (z=-15.5): objects with vWorldPos.z > uScanZ have been scanned!
          float scanned = uScanActive * smoothstep(uScanZ - 0.55, uScanZ + 0.55, vWorldPos.z);
          vec3 col = mix(rgbCol, irCol, scanned);

          // Blazing amber laser slice right on uScanZ (d*d avoids GLSL pow(negative, 2.0) NaN!)
          float dz = (vWorldPos.z - uScanZ) * 3.4;
          float edge = exp(-(dz * dz)) * uScanActive;
          col += vec3(1.0, 0.55, 0.16) * edge * 1.8;

          gl_FragColor = vec4(col, uOpacity);
        }
      `,
    });
  }

  // Helper to add crisp glowing architectural wireframe edges to boxes
  function addBoxWithEdges(w, h, d, x, y, z, rgbHex, heat, edgeHex = 0x38bdf8, edgeOp = 0.28, emissive = 0.0) {
    const m = new Mesh(new BoxGeometry(w, h, d), makeDualMaterial(rgbHex, heat, emissive));
    m.position.set(x, y, z);
    group.add(m);

    const hw = w / 2, hh = h / 2, hd = d / 2;
    const pts = [
      // Top rectangle
      -hw, hh, -hd, hw, hh, -hd, hw, hh, -hd, hw, hh, hd, hw, hh, hd, -hw, hh, hd, -hw, hh, hd, -hw, hh, -hd,
      // Vertical corners
      -hw, -hh, -hd, -hw, hh, -hd, hw, -hh, -hd, hw, hh, -hd, hw, -hh, hd, hw, hh, hd, -hw, -hh, hd, -hw, hh, hd,
    ];
    const eGeo = new BufferGeometry();
    eGeo.setAttribute("position", new Float32BufferAttribute(pts, 3));
    const eMat = new LineBasicMaterial({ color: edgeHex, transparent: true, opacity: edgeOp, blending: AdditiveBlending });
    const eLines = new LineSegments(eGeo, eMat);
    eLines.position.set(x, y, z);
    group.add(eLines);
    return { mesh: m, edgeMat: eMat, baseEdgeOp: edgeOp };
  }

  const edgeItems = [];

  // --- 1. Twilight Sky Backdrop Gradient ---
  const skyMat = new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uDarkness, uFog, uScanActive, uOpacity;
      varying vec2 vUv;
      void main() {
        vec3 topC = mix(vec3(0.06, 0.11, 0.22), vec3(0.03, 0.05, 0.10), uDarkness);
        vec3 botC = mix(vec3(0.16, 0.26, 0.42), vec3(0.07, 0.11, 0.18), uDarkness);
        vec3 col = mix(botC, topC, vUv.y);
        col = mix(col, vec3(0.42, 0.48, 0.56), uFog * 0.65 * (1.0 - 0.6 * uScanActive));
        col = mix(col, vec3(0.06, 0.04, 0.14), uScanActive * 0.7);
        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });
  const sky = new Mesh(new PlaneGeometry(46, 22), skyMat);
  sky.position.set(0, 6.0, -18.5);
  group.add(sky);

  // --- 2. Road, Glowing Perspective Grid & Sidewalks ---
  const road = new Mesh(new PlaneGeometry(9.2, 30.0), makeDualMaterial("#253449", 0.12));
  road.rotation.x = -Math.PI / 2;
  road.position.set(0, -1.6, -4.5);
  group.add(road);

  for (const side of [-1, 1]) {
    edgeItems.push(addBoxWithEdges(3.4, 0.24, 30.0, side * 5.9, -1.48, -4.5, "#334660", 0.14, 0x38bdf8, 0.24));
  }

  // Glowing road center dashes & curb lines
  const roadPts = [];
  for (let z = 6; z > -17; z -= 2.0) {
    roadPts.push(0, -1.56, z, 0, -1.56, z - 1.05);
  }
  roadPts.push(-4.2, -1.56, 6, -4.2, -1.56, -17, 4.2, -1.56, 6, 4.2, -1.56, -17);
  const roadLineGeo = new BufferGeometry();
  roadLineGeo.setAttribute("position", new Float32BufferAttribute(roadPts, 3));
  const roadLineMat = new LineBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.6, blending: AdditiveBlending });
  group.add(new LineSegments(roadLineGeo, roadLineMat));

  // --- 3. 3D Buildings with Glowing Cyan Edges & Warm Lit Windows ---
  const bldgSpecs = [
    [-7.6, 5.4, 4.2, -2.0],
    [-7.9, 7.6, 4.6, -7.6],
    [-7.5, 6.2, 4.4, -13.4],
    [7.6, 6.2, 4.2, -2.4],
    [7.9, 8.0, 4.6, -8.2],
    [7.5, 5.8, 4.4, -13.8],
  ];
  const winGeo = new PlaneGeometry(0.45, 0.55);
  const winMatWarm = makeDualMaterial("#ffd166", 0.25, 0.9);
  const winMatCool = makeDualMaterial("#60a5fa", 0.18, 0.8);

  for (const [bx, bh, bd, bz] of bldgSpecs) {
    edgeItems.push(addBoxWithEdges(3.4, bh, bd, bx, -1.5 + bh / 2, bz, "#22314a", 0.15, 0x38bdf8, 0.34));
    // Facade lit windows facing the street
    const faceX = bx < 0 ? bx + 1.72 : bx - 1.72;
    const rotY = bx < 0 ? Math.PI / 2 : -Math.PI / 2;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        if ((r + c) % 2 === 0) {
          const w = new Mesh(winGeo, (r * 3 + c) % 3 === 0 ? winMatCool : winMatWarm);
          w.position.set(faceX, 0.2 + r * 1.25, bz - 1.2 + c * 1.2);
          w.rotation.y = rotY;
          group.add(w);
        }
      }
    }
  }

  // --- 4. 3D Streetlamps with Bright Emissive Bulbs & Volumetric Cones ---
  const lampConeGeo = createFrustumGeometry(0.14, 1.85, 4.6, 16, true);
  const lampConeMat = new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uOpacity, uScanActive, uFog;
      varying vec2 vUv;
      void main() {
        float fade = pow(max(0.0001, vUv.y), 1.6) * (0.28 + 0.18 * uFog) * (1.0 - 0.65 * uScanActive);
        gl_FragColor = vec4(1.0, 0.85, 0.45, fade * uOpacity);
      }
    `,
  });

  for (const [lx, lz] of [
    [-4.1, -1.4],
    [4.1, -3.2],
    [-4.1, -8.8],
    [4.1, -10.8],
  ]) {
    const pole = new Mesh(createFrustumGeometry(0.06, 0.08, 4.8, 8), makeDualMaterial("#475569", 0.12));
    pole.position.set(lx, 0.8, lz);
    group.add(pole);

    const bx = lx + (lx < 0 ? 0.65 : -0.65);
    const bulb = new Mesh(createSphereGeometry(0.2, 12, 8), makeDualMaterial("#ffe8a3", 0.95, 1.1));
    bulb.position.set(bx, 3.15, lz);
    group.add(bulb);

    const cone = new Mesh(lampConeGeo, lampConeMat);
    cone.position.set(bx, 0.85, lz);
    group.add(cone);
  }

  // --- 5. 3D Pedestrians & Cyclist (Clear in RGB, Blazing Gold-Orange in Thermal IR!) ---
  const headGeo = createSphereGeometry(0.22, 14, 10);
  const torsoGeo = createFrustumGeometry(0.24, 0.19, 0.76, 12);
  const legGeo = createFrustumGeometry(0.09, 0.075, 0.74, 8);

  function add3DPerson(x, z, coatHex, isCyclist = false) {
    const p = new Group();
    p.position.set(x, -1.5, z);
    const head = new Mesh(headGeo, makeDualMaterial("#f0c8a8", 0.99, 0.2));
    head.position.y = 1.6;
    const torso = new Mesh(torsoGeo, makeDualMaterial(coatHex, 0.88, 0.16));
    torso.position.y = 1.04;
    const legL = new Mesh(legGeo, makeDualMaterial("#334155", 0.68, 0.08));
    legL.position.set(-0.12, 0.37, 0);
    const legR = new Mesh(legGeo, makeDualMaterial("#334155", 0.68, 0.08));
    legR.position.set(0.12, 0.37, 0);
    p.add(head, torso, legL, legR);
    if (isCyclist) {
      const frame = new Mesh(new BoxGeometry(0.14, 0.45, 1.45), makeDualMaterial("#94a3b8", 0.42, 0.1));
      frame.position.set(0, 0.46, 0);
      p.add(frame);
    }
    group.add(p);
  }

  add3DPerson(-1.35, -3.2, "#3b82f6", false);
  add3DPerson(-0.25, -5.6, "#60a5fa", false);
  add3DPerson(1.25, -4.0, "#38bdf8", true);
  add3DPerson(-2.1, -8.2, "#4f7cac", false);

  // --- 6. 3D Parked Car with Glowing Headlights & Hot Thermal Engine Hood ---
  edgeItems.push(addBoxWithEdges(1.8, 0.68, 3.6, 2.75, -1.06, -6.5, "#3b5272", 0.38, 0x7dd3fc, 0.3));
  edgeItems.push(addBoxWithEdges(1.5, 0.56, 1.7, 2.75, -0.48, -6.7, "#2c405c", 0.28, 0x7dd3fc, 0.25));
  const carHoodHeat = new Mesh(new BoxGeometry(1.6, 0.18, 1.2), makeDualMaterial("#425b7d", 0.94, 0.12));
  carHoodHeat.position.set(2.75, -0.66, -5.2);
  const hlL = new Mesh(new BoxGeometry(0.28, 0.16, 0.1), makeDualMaterial("#fef08a", 0.8, 1.1));
  hlL.position.set(2.15, -1.02, -4.68);
  const hlR = new Mesh(new BoxGeometry(0.28, 0.16, 0.1), makeDualMaterial("#fef08a", 0.8, 1.1));
  hlR.position.set(3.35, -1.02, -4.68);
  group.add(carHoodHeat, hlL, hlR);

  // --- 7. Vivid GREEN Wheelie Bin (Key Prop for Act 02 Color Loss & Fig. 7!) ---
  edgeItems.push(addBoxWithEdges(0.76, 1.15, 0.76, -3.35, -0.92, -2.4, "#22c55e", 0.14, 0x4ade80, 0.55, 0.35));
  const binLid = new Mesh(new BoxGeometry(0.84, 0.14, 0.84), makeDualMaterial("#16a34a", 0.14, 0.28));
  binLid.position.set(-3.35, -0.28, -2.4);
  group.add(binLid);

  // --- 8. Glowing 3D Amber Thermal Scanning Wall (Act 02) ---
  const scanPlaneMat = new ShaderMaterial({
    uniforms: shared,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uScanActive, uOpacity;
      varying vec2 vUv;
      void main() {
        float grid = max(
          smoothstep(0.92, 1.0, abs(sin(vUv.x * 38.0))),
          smoothstep(0.92, 1.0, abs(sin(vUv.y * 20.0)))
        );
        float edge = 1.0 - smoothstep(0.04, 0.42, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
        float a = (0.16 + 0.38 * grid + 0.45 * edge) * uScanActive * uOpacity;
        gl_FragColor = vec4(1.0, 0.50, 0.14, a);
      }
    `,
  });
  const scanPlane = new Mesh(new PlaneGeometry(15.0, 8.0), scanPlaneMat);
  scanPlane.position.set(0, 1.9, 6);
  group.add(scanPlane);

  // --- 9. 600 Luminous Volumetric Fog Particles ---
  const rng = createSceneRandom(777);
  const fogCount = 600;
  const fogPos = new Float32Array(fogCount * 3);
  const fogSize = new Float32Array(fogCount);
  const fogSeed = new Float32Array(fogCount);
  for (let i = 0; i < fogCount; i++) {
    fogPos[i * 3] = rng.range(-7.0, 7.0);
    fogPos[i * 3 + 1] = rng.range(-1.4, 3.6);
    fogPos[i * 3 + 2] = rng.range(-14.0, 3.0);
    fogSize[i] = rng.range(130, 270);
    fogSeed[i] = rng() * 6.28;
  }
  const fogGeo = new BufferGeometry();
  fogGeo.setAttribute("position", new Float32BufferAttribute(fogPos, 3));
  fogGeo.setAttribute("aSize", new Float32BufferAttribute(fogSize, 1));
  fogGeo.setAttribute("aSeed", new Float32BufferAttribute(fogSeed, 1));
  const fogMat = new ShaderMaterial({
    uniforms: { ...shared, uPx: { value: 1 } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute float aSize, aSeed;
      uniform float uTime, uPx, uScanZ, uScanActive;
      varying float vClear;
      void main() {
        vec3 p = position;
        p.x += sin(uTime * 0.45 + aSeed) * 0.65;
        p.y += cos(uTime * 0.32 + aSeed * 1.3) * 0.25;
        vClear = 1.0 - uScanActive * smoothstep(uScanZ - 0.8, uScanZ + 0.8, p.z);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(6.0, aSize * uPx / max(1.5, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uFog, uOpacity;
      varying float vClear;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 2.8) * (1.0 - smoothstep(0.72, 1.0, d)) * uFog * 0.36 * vClear * uOpacity;
        if (a < 0.005) discard;
        gl_FragColor = vec4(0.68, 0.75, 0.84, a);
      }
    `,
  });
  const fogParticles = new Points(fogGeo, fogMat);
  fogParticles.frustumCulled = false;
  group.add(fogParticles);

  const projectedAnchors = [
    { id: "st-ped", pos: new Vector3(-1.35, 0.55, -3.2), kZh: "RGB 退化盲区", vZh: "0.97 浓雾下人影消失 (63.0%)", kEn: "RGB BLIND SPOT", vEn: "Pedestrians lost in 0.97 fog (63.0%)", tone: "red", alpha: 0 },
    { id: "st-heat", pos: new Vector3(1.25, 0.65, -4.0), kZh: "LWIR 长波热源", vZh: "体温与热引擎直接穿透浓雾", kEn: "LWIR THERMAL TARGET", vEn: "Body & engine heat pierce fog", tone: "amber", alpha: 0 },
    { id: "st-bin", pos: new Vector3(-3.35, 0.15, -2.4), kZh: "IR-ONLY 边界", vZh: "绿色垃圾桶 → 红外仅剩冷灰 (77.76%)", kEn: "IR-ONLY LIMIT", vEn: "Green bin → cold gray in IR (77.76%)", tone: "cyan", alpha: 0 },
  ];

  function update(pageT, elapsed, pixelRatio, vh) {
    const vis = timeEnvelope(pageT, 0.0, 0.5, 40.8, 42.6);
    group.visible = vis > 0.002;
    if (!group.visible) {
      for (const a of projectedAnchors) a.alpha = 0;
      return;
    }

    shared.uTime.value = elapsed;
    shared.uOpacity.value = easings.smooth(vis);
    fogMat.uniforms.uPx.value = (vh / 860) * pixelRatio;

    const dark = easings.inOut2(timeProgress(pageT, 14.2, 18.8));
    const fog = easings.inOut2(timeProgress(pageT, 18.2, 23.8));
    shared.uDarkness.value = dark;
    shared.uFog.value = fog;

    const scanOn = timeProgress(pageT, 26.0, 26.8);
    const sweep = easings.inOut3(timeProgress(pageT, 26.3, 33.2));
    const zVal = lerp(4.5, -16.5, sweep);
    shared.uScanActive.value = scanOn;
    shared.uScanZ.value = zVal;
    scanPlane.position.z = zVal;
    scanPlane.visible = scanOn > 0.01 && sweep < 0.99;

    projectedAnchors[0].alpha = easings.smooth(timeEnvelope(pageT, 19.2, 20.4, 25.2, 26.2));
    projectedAnchors[1].alpha = easings.smooth(timeEnvelope(pageT, 28.0, 29.2, 33.4, 34.4));
    projectedAnchors[2].alpha = easings.smooth(timeEnvelope(pageT, 34.2, 35.4, 40.6, 41.8));

    roadLineMat.opacity = 0.6 * shared.uOpacity.value * (1 - fog * 0.5);
    for (const item of edgeItems) {
      item.edgeMat.opacity = item.baseEdgeOp * shared.uOpacity.value * (scanOn > 0.5 ? 0.45 : 1.0);
    }
  }

  return { group, shared, projectedAnchors, update };
}
