import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from "../lib/three.js";
import {
  createSceneRandom,
  easings,
  lerp,
  timeEnvelope,
  timeProgress,
} from "../math.js";

// Build a single merged 3D Cube Voxel BufferGeometry for all 1,152 (576 RGB + 576 IR) patches!
// 1 draw call for 1,152 true 3D lit crystal cubes with independent height, Z-split, concat, addition & collapse.
function buildVoxelCubeBuffer(textures) {
  const N = textures.gridN; // 24
  const perLayer = N * N; // 576
  const total = perLayer * 2; // 1152
  const span = 5.6;
  const step = span / N;
  const halfSize = step * 0.39;

  // Unit cube face definitions (6 faces, 4 verts each = 24 verts, 36 indices)
  const faces = [
    { n: [0, 0, 1], v: [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]] },
    { n: [0, 0, -1], v: [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]] },
    { n: [0, 1, 0], v: [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]] },
    { n: [0, -1, 0], v: [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]] },
    { n: [1, 0, 0], v: [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]] },
    { n: [-1, 0, 0], v: [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]] },
  ];

  const vertsPerCube = 24;
  const idxPerCube = 36;
  const pos = new Float32Array(total * vertsPerCube * 3);
  const norm = new Float32Array(total * vertsPerCube * 3);
  const aCenter = new Float32Array(total * vertsPerCube * 3);
  const aConcat = new Float32Array(total * vertsPerCube * 3);
  const aColor = new Float32Array(total * vertsPerCube * 3);
  const aLayer = new Float32Array(total * vertsPerCube);
  const aHeat = new Float32Array(total * vertsPerCube);
  const aGridUV = new Float32Array(total * vertsPerCube * 2);
  const indices = new Uint32Array(total * idxPerCube);

  for (let layer = 0; layer < 2; layer++) {
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        const cIdx = layer * perLayer + gy * N + gx;
        const cx = (gx - (N - 1) / 2) * step;
        const cy = ((N - 1) / 2 - gy) * step;
        const cz = layer === 0 ? 1.55 : -1.55;

        const concatX = cx * 0.68 + (layer === 0 ? -2.35 : 2.35);
        const concatY = cy * 0.68;

        const src = layer === 0 ? textures.rgbPatches : textures.irPatches;
        const pOff = (gy * N + gx) * 3;
        const cr = src[pOff];
        const cg = src[pOff + 1];
        const cb = src[pOff + 2];
        const heat = textures.heatMap[gy * N + gx];

        const vBase = cIdx * vertsPerCube;
        const iBase = cIdx * idxPerCube;
        let vCursor = 0;
        let iCursor = 0;

        for (const f of faces) {
          const fv0 = vBase + vCursor;
          for (const [vx, vy, vz] of f.v) {
            const vi = vBase + vCursor;
            pos[vi * 3] = vx * halfSize;
            pos[vi * 3 + 1] = vy * halfSize;
            pos[vi * 3 + 2] = vz * halfSize;
            norm[vi * 3] = f.n[0];
            norm[vi * 3 + 1] = f.n[1];
            norm[vi * 3 + 2] = f.n[2];
            aCenter[vi * 3] = cx;
            aCenter[vi * 3 + 1] = cy;
            aCenter[vi * 3 + 2] = cz;
            aConcat[vi * 3] = concatX;
            aConcat[vi * 3 + 1] = concatY;
            aConcat[vi * 3 + 2] = 0;
            aColor[vi * 3] = cr;
            aColor[vi * 3 + 1] = cg;
            aColor[vi * 3 + 2] = cb;
            aLayer[vi] = layer;
            aHeat[vi] = heat;
            aGridUV[vi * 2] = gx;
            aGridUV[vi * 2 + 1] = gy;
            vCursor++;
          }
          indices[iBase + iCursor++] = fv0;
          indices[iBase + iCursor++] = fv0 + 1;
          indices[iBase + iCursor++] = fv0 + 2;
          indices[iBase + iCursor++] = fv0;
          indices[iBase + iCursor++] = fv0 + 2;
          indices[iBase + iCursor++] = fv0 + 3;
        }
      }
    }
  }

  const geo = new BufferGeometry();
  geo.setAttribute("position", new Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new Float32BufferAttribute(norm, 3));
  geo.setAttribute("aCenter", new Float32BufferAttribute(aCenter, 3));
  geo.setAttribute("aConcat", new Float32BufferAttribute(aConcat, 3));
  geo.setAttribute("aColor", new Float32BufferAttribute(aColor, 3));
  geo.setAttribute("aLayer", new Float32BufferAttribute(aLayer, 1));
  geo.setAttribute("aHeat", new Float32BufferAttribute(aHeat, 1));
  geo.setAttribute("aGridUV", new Float32BufferAttribute(aGridUV, 2));
  geo.setIndex(new BufferAttribute(indices, 1));
  return { geo, N, step, total, aConcat };
}

// Acts 03 (3D Voxel Split), 04 (Addition Pollution + 4x Attention Matrix Wall), 06 (Multi-Scale Cones r=1->2->3 & 2N->N Collapse)
export function createVoxelLatticeScene(textures) {
  const group = new Group();
  const { geo, N, step } = buildVoxelCubeBuffer(textures);

  const voxelU = {
    uOpacity: { value: 0 },
    uSplit: { value: 0 },
    uAddMode: { value: 0 },
    uConcat: { value: 0 },
    uCollapse: { value: 0 },
    uFusedMix: { value: 0 },
    uRadius: { value: 0 },
    uAttnActive: { value: 0 },
    uTime: { value: 0 },
  };

  const voxelMat = new ShaderMaterial({
    uniforms: voxelU,
    transparent: true,
    vertexShader: `
      attribute vec3 aCenter, aConcat, aColor;
      attribute float aLayer, aHeat;
      attribute vec2 aGridUV;

      uniform float uSplit, uAddMode, uConcat, uCollapse, uFusedMix, uRadius, uAttnActive, uTime;
      varying vec3 vCol;
      varying vec3 vNormal;
      varying float vAlpha;
      varying float vFocus;

      float distFoci(vec2 uv) {
        float d = 99.0;
        d = min(d, length(uv - vec2(9.0, 15.0)));
        d = min(d, length(uv - vec2(11.0, 14.0)));
        d = min(d, length(uv - vec2(14.0, 16.0)));
        d = min(d, length(uv - vec2(6.0, 16.0)));
        return d;
      }

      void main() {
        // Z thickness extrudes taller on high-heat IR peaks and fused targets!
        float zScale = 0.55 + (aLayer > 0.5 ? aHeat * 3.8 : (0.45 + aHeat * 2.4 * uFusedMix));
        vec3 localP = vec3(position.x, position.y, position.z * zScale);

        // Collapse during Addition (uAddMode) or final 2N->N Fusion (uCollapse)
        float zSep = aCenter.z * uSplit * (1.0 - uAddMode * 0.96) * (1.0 - uCollapse);
        vec3 aligned = vec3(aCenter.x, aCenter.y, zSep);
        vec3 center = mix(aligned, aConcat, uConcat);
        center.z += sin(aGridUV.x * 0.3 + aGridUV.y * 0.25 + uTime * 1.4) * 0.04 * uSplit * (1.0 - uCollapse);

        float dF = distFoci(aGridUV);
        float inCone = uAttnActive * (1.0 - smoothstep(uRadius - 0.35, uRadius + 0.45, dF));
        vFocus = inCone;

        vec3 rgbTint = mix(vec3(0.11, 0.36, 0.58), vec3(0.22, 0.78, 0.98), 0.35 + length(aColor) * 0.75);
        vec3 irTint  = mix(vec3(0.28, 0.10, 0.08), vec3(1.00, 0.45, 0.12), 0.22 + aHeat * 1.3);
        irTint = mix(irTint, vec3(1.0, 0.90, 0.52), smoothstep(0.55, 0.95, aHeat));

        vec3 baseC = aLayer < 0.5 ? rgbTint : irTint;
        // Direct Addition noise pollution (muddy desaturated gray-brown interference!)
        float noise = fract(sin(dot(aGridUV, vec2(12.9898, 78.233)) + floor(uTime * 10.0)) * 43758.5453);
        vec3 muddy = mix(vec3(0.45, 0.43, 0.42), vec3(0.72, 0.55, 0.48), noise);
        baseC = mix(baseC, muddy, uAddMode * 0.78);

        // Highlight inside expanding local attention cone
        baseC = mix(baseC, vec3(1.0, 0.88, 0.46), inCone * (aLayer > 0.5 ? 0.8 : 0.35));
        // Unified crisp teal Z_fused after 2N->N collapse
        vec3 fusedC = mix(vec3(0.08, 0.48, 0.52), vec3(0.18, 0.94, 0.84), 0.28 + aHeat * 0.85);
        fusedC = mix(fusedC, vec3(0.94, 1.0, 0.97), smoothstep(0.58, 0.95, aHeat));
        vCol = mix(baseC, fusedC, uFusedMix);

        vNormal = normal;
        float layerVis = aLayer > 0.5 ? (1.0 - smoothstep(0.62, 1.0, uCollapse)) : 1.0;
        vAlpha = (0.78 + 0.22 * aHeat) * layerVis;

        gl_Position = projectionMatrix * modelViewMatrix * vec4(center + localP * (1.0 - 0.24 * uConcat), 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vCol;
      varying vec3 vNormal;
      varying float vAlpha;
      varying float vFocus;
      void main() {
        vec3 L = normalize(vec3(0.4, 0.7, 0.8));
        float ndl = max(0.32, dot(vNormal, L));
        vec3 c = vCol * (ndl + 0.38 * vFocus);
        gl_FragColor = vec4(c, vAlpha * uOpacity);
      }
    `,
  });

  const voxelMesh = new Mesh(geo, voxelMat);
  voxelMesh.frustumCulled = false;
  group.add(voxelMesh);

  // --- 2. Vertical Laser Registration Columns (Act 03) ---
  const railPts = [];
  for (let gy = 2; gy < N; gy += 3) {
    for (let gx = 2; gx < N; gx += 3) {
      const x = (gx - (N - 1) / 2) * step;
      const y = ((N - 1) / 2 - gy) * step;
      railPts.push(x, y, 1.55, x, y, -1.55);
    }
  }
  const railGeo = new BufferGeometry();
  railGeo.setAttribute("position", new Float32BufferAttribute(railPts, 3));
  const railU = { uOpacity: { value: 0 }, uSplit: { value: 0 } };
  const railMat = new ShaderMaterial({
    uniforms: railU,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uSplit;
      void main() {
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y, position.z * uSplit, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() { gl_FragColor = vec4(0.32, 0.78, 1.0, uOpacity * 0.34); }
    `,
  });
  group.add(new LineSegments(railGeo, railMat));

  // --- 3. 3D 4× Attention Matrix Wall (Behind Lattice in Act 04 & Shrinking Back to 1/4 in Act 06!) ---
  const wallU = {
    uOpacity: { value: 0 },
    uExpand: { value: 0 }, // 0 = 1x (576x576 cyan), 1 = 4x (1152x1152 crimson overload!)
    uTime: { value: 0 },
  };
  const wallMat = new ShaderMaterial({
    uniforms: wallU,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    blending: AdditiveBlending,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity, uExpand, uTime;
      varying vec2 vUv;
      void main() {
        // Bottom-left quadrant (0..0.5, 0..0.5) is the 1x N^2 baseline; full square is 4x (2N)^2!
        vec2 uv = vUv;
        float in1x = step(uv.x, 0.5) * step(uv.y, 0.5);
        float activeArea = mix(in1x, 1.0, uExpand);
        if (activeArea < 0.01) discard;

        vec2 g = abs(fract(uv * 24.0 - 0.5) - 0.5) / 0.055;
        float grid = 1.0 - min(min(g.x, g.y), 1.0);
        float diag = exp(-abs(uv.x - uv.y) * 24.0);
        float pulse = 0.6 + 0.4 * sin((uv.x + uv.y) * 18.0 - uTime * 5.0);

        vec3 baseCol = mix(vec3(0.18, 0.85, 0.82), vec3(0.96, 0.20, 0.24), uExpand * (1.0 - 0.35 * in1x));
        float border1x = (abs(uv.x - 0.5) < 0.008 && uv.y <= 0.5) || (abs(uv.y - 0.5) < 0.008 && uv.x <= 0.5) ? 1.0 : 0.0;
        vec3 col = baseCol * (0.14 + 0.45 * grid + 0.55 * diag * pulse) + vec3(0.22, 0.92, 0.88) * border1x * 0.9;
        gl_FragColor = vec4(col, (0.28 + 0.42 * grid + 0.3 * border1x) * uOpacity * activeArea);
      }
    `,
  });
  const attnWall = new Mesh(new PlaneGeometry(7.2, 7.2), wallMat);
  attnWall.position.set(0, 0.1, -3.4);
  group.add(attnWall);

  // --- 4. Act 06 Multi-Scale Local Cross-Attention Light Cones (r=1 -> r=2 -> r=3) ---
  const focalQueries = [
    [9, 15],
    [11, 14],
    [14, 16],
    [6, 16],
  ];
  const maxSegs = 680;
  const conePos = new Float32Array(maxSegs * 6);
  const coneT = new Float32Array(maxSegs * 2);
  const coneGeo = new BufferGeometry();
  coneGeo.setAttribute("position", new BufferAttribute(conePos, 3).setUsage(DynamicDrawUsage));
  coneGeo.setAttribute("aT", new BufferAttribute(coneT, 1).setUsage(DynamicDrawUsage));
  const coneU = { uOpacity: { value: 0 }, uTime: { value: 0 } };
  const coneMat = new ShaderMaterial({
    uniforms: coneU,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute float aT;
      varying float vT;
      void main() {
        vT = aT;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity, uTime;
      varying float vT;
      void main() {
        float flow = fract(vT * 2.2 - uTime * 1.65);
        float df = (flow - 0.5) * 4.2;
        float beam = 0.25 + 1.05 * exp(-(df * df));
        vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(0.18, 0.94, 0.84), vT);
        gl_FragColor = vec4(col, uOpacity * 0.68 * beam);
      }
    `,
  });
  const localCones = new LineSegments(coneGeo, coneMat);
  localCones.frustumCulled = false;
  group.add(localCones);

  function rebuildCones(radius, zHalf) {
    let seg = 0;
    const rInt = Math.ceil(radius);
    for (const [qx, qy] of focalQueries) {
      const topX = (qx - (N - 1) / 2) * step;
      const topY = ((N - 1) / 2 - qy) * step;
      for (let dy = -rInt; dy <= rInt; dy++) {
        for (let dx = -rInt; dx <= rInt; dx++) {
          if (Math.hypot(dx, dy) > radius + 0.08) continue;
          const nx = qx + dx;
          const ny = qy + dy;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N || seg >= maxSegs) continue;
          const botX = (nx - (N - 1) / 2) * step;
          const botY = ((N - 1) / 2 - ny) * step;
          const o = seg * 6;
          conePos[o] = botX;
          conePos[o + 1] = botY;
          conePos[o + 2] = -zHalf;
          conePos[o + 3] = topX;
          conePos[o + 4] = topY;
          conePos[o + 5] = zHalf;
          coneT[seg * 2] = 0;
          coneT[seg * 2 + 1] = 1;
          seg++;
        }
      }
    }
    coneGeo.setDrawRange(0, seg * 2);
    coneGeo.attributes.position.needsUpdate = true;
    coneGeo.attributes.aT.needsUpdate = true;
  }

  let lastConeKey = "";

  const projectedAnchors = [
    { id: "vx-rgb", pos: new Vector3(-2.6, 2.2, 1.55), kZh: "Z_RGB (576 TOKENS)", vZh: "保留色彩纹理 · 浓雾区塌陷", kEn: "Z_RGB (576 TOKENS)", vEn: "Color cues · fogged areas dim", tone: "cyan", alpha: 0 },
    { id: "vx-ir", pos: new Vector3(2.6, -2.1, -1.55), kZh: "Z_IR (576 TOKENS)", vZh: "热源峰值高耸 · 坐标 (u,v) 对齐", kEn: "Z_IR (576 TOKENS)", vEn: "Hot peaks elevated · (u,v) aligned", tone: "amber", alpha: 0 },
    { id: "vx-add", pos: new Vector3(0, 2.55, 0.2), kZh: "ELEMENT-WISE ADDITION", vZh: "雾噪混入热源 · Table D 仅 1/13 胜", kEn: "ELEMENT-WISE ADDITION", vEn: "Fog noise corrupts heat · 1/13 wins", tone: "amber", alpha: 0 },
    { id: "vx-wall", pos: new Vector3(0, 2.9, -3.2), kZh: "O(4N²) ATTENTION WALL", vZh: "2N = 1,152 面积膨胀 4× · 0/13 胜", kEn: "O(4N²) ATTENTION WALL", vEn: "2N = 1,152 expands 4× · 0/13 wins", tone: "red", alpha: 0 },
    { id: "vx-cone", pos: new Vector3(-2.1, 0.2, 0.4), kZh: "MULTI-SCALE LOCAL xATTN", vZh: "r = 1 → 2 → 3 逐级吸收邻域热能", kEn: "MULTI-SCALE LOCAL xATTN", vEn: "r = 1 → 2 → 3 absorbs local heat", tone: "amber", alpha: 0 },
    { id: "vx-fused", pos: new Vector3(0, 2.45, 0.2), kZh: "Z_FUSED (N = 576)", vZh: "2N → N 坍缩 · 算力 -75% · 参数 +0.7%", kEn: "Z_FUSED (N = 576)", vEn: "2N → N collapse · -75% attn · +0.7% params", tone: "teal", alpha: 0 },
  ];

  function update(pageT, elapsed) {
    const visA = timeEnvelope(pageT, 41.6, 43.2, 76.5, 78.2);
    const visB = timeEnvelope(pageT, 101.2, 102.8, 124.8, 126.4);
    const vis = Math.max(visA, visB);
    group.visible = vis > 0.002;
    if (!group.visible) {
      for (const a of projectedAnchors) a.alpha = 0;
      return;
    }

    voxelU.uTime.value = elapsed;
    voxelU.uOpacity.value = easings.smooth(vis);

    const split = easings.inOut3(timeProgress(pageT, 42.4, 47.0));
    const addMode = easings.inOut2(timeEnvelope(pageT, 58.0, 59.8, 63.6, 65.2));
    const concat = easings.inOut3(timeEnvelope(pageT, 65.4, 67.8, 76.0, 77.6));
    const collapse = easings.inOut3(timeProgress(pageT, 116.5, 120.2));

    voxelU.uSplit.value = split;
    voxelU.uAddMode.value = addMode;
    voxelU.uConcat.value = concat;
    voxelU.uCollapse.value = collapse;
    voxelU.uFusedMix.value = easings.smooth(timeProgress(pageT, 116.0, 119.8));

    railU.uSplit.value = split;
    railU.uOpacity.value = timeEnvelope(pageT, 45.0, 47.2, 56.8, 58.4) * voxelU.uOpacity.value;

    const wallAct04 = timeEnvelope(pageT, 66.2, 68.0, 76.2, 77.8);
    const wallAct06 = timeEnvelope(pageT, 115.0, 116.5, 124.2, 125.8);
    wallU.uOpacity.value = Math.max(wallAct04, wallAct06 * 0.85);
    wallU.uExpand.value =
      pageT < 95
        ? easings.inOut3(timeProgress(pageT, 68.2, 71.5))
        : 1.0 - easings.inOut3(timeProgress(pageT, 116.8, 120.2));
    wallU.uTime.value = elapsed;
    attnWall.visible = wallU.uOpacity.value > 0.01;

    const attnEnv = timeEnvelope(pageT, 102.2, 103.6, 116.2, 118.0);
    const rStage =
      pageT < 107.0
        ? lerp(0.5, 1.15, easings.out3(timeProgress(pageT, 102.6, 105.0)))
        : pageT < 111.8
          ? lerp(1.15, 2.2, easings.inOut2(timeProgress(pageT, 107.0, 109.8)))
          : lerp(2.2, 3.25, easings.inOut2(timeProgress(pageT, 111.8, 114.8)));

    voxelU.uAttnActive.value = attnEnv;
    voxelU.uRadius.value = rStage;

    projectedAnchors[0].alpha = easings.smooth(timeEnvelope(pageT, 44.0, 45.5, 56.5, 57.8));
    projectedAnchors[1].alpha = easings.smooth(timeEnvelope(pageT, 44.5, 46.0, 56.5, 57.8));
    projectedAnchors[2].alpha = easings.smooth(timeEnvelope(pageT, 58.5, 59.8, 64.0, 65.2));
    projectedAnchors[3].alpha = easings.smooth(timeEnvelope(pageT, 68.5, 70.0, 76.0, 77.4));
    projectedAnchors[4].alpha = easings.smooth(timeEnvelope(pageT, 103.2, 104.5, 115.2, 116.5));
    projectedAnchors[5].alpha = easings.smooth(timeEnvelope(pageT, 118.2, 119.6, 124.5, 125.8));

    coneU.uTime.value = elapsed;
    coneU.uOpacity.value = attnEnv * (1 - collapse * 0.85) * voxelU.uOpacity.value;
    localCones.visible = coneU.uOpacity.value > 0.01;
    if (localCones.visible) {
      const zHalf = 1.55 * split * (1 - collapse);
      const key = `${rStage.toFixed(2)}|${zHalf.toFixed(2)}`;
      if (key !== lastConeKey) {
        lastConeKey = key;
        rebuildCones(rStage, zHalf);
      }
    }
  }

  return { group, projectedAnchors, update };
}
