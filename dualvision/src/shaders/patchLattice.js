import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  DynamicDrawUsage,
  Float32BufferAttribute,
  Group,
  LineSegments,
  Points,
  ShaderMaterial,
} from "../lib/three.js";
import {
  clamp01,
  createSceneRandom,
  easings,
  lerp,
  timeEnvelope,
  timeProgress,
} from "../math.js";

// Acts 03, 04, 05 centerpiece:
// - Dual 24x24 (576) registered 3D crystal token lattices (RGB upper cyan + IR lower amber)
// - Act 04: 2N=1,152 flat concatenation & crimson O(4N^2) dense attention web
// - Act 05: 3-layer expanding 2D local cross-attention cones (r=1 -> r=2 -> r=3) + thermal particle injection + 2N->N teal collapse
export function createDualPatchLatticeScene(textures) {
  const group = new Group();
  const N = textures.gridN; // 24
  const countPerLayer = N * N; // 576
  const totalPatches = countPerLayer * 2; // 1152
  const span = 5.4;
  const step = span / N;

  // --- 1. Dual-Layer 24x24 Patch Points (1,152 instanced-style glowing crystal tiles via GLSL Points) ---
  const basePos = new Float32Array(totalPatches * 3);
  const concatPos = new Float32Array(totalPatches * 3);
  const aColor = new Float32Array(totalPatches * 3);
  const aLayer = new Float32Array(totalPatches); // 0 = RGB (upper), 1 = IR (lower)
  const aHeat = new Float32Array(totalPatches);
  const aGridUV = new Float32Array(totalPatches * 2);

  for (let layer = 0; layer < 2; layer++) {
    for (let gy = 0; gy < N; gy++) {
      for (let gx = 0; gx < N; gx++) {
        const idx = layer * countPerLayer + gy * N + gx;
        const x = (gx - (N - 1) / 2) * step;
        const y = ((N - 1) / 2 - gy) * step;
        const z = layer === 0 ? 1.35 : -1.35;

        basePos[idx * 3] = x;
        basePos[idx * 3 + 1] = y;
        basePos[idx * 3 + 2] = z;

        // Concatenation layout (Act 04): side-by-side 2N flat sequence!
        concatPos[idx * 3] = x * 0.72 + (layer === 0 ? -2.35 : 2.35);
        concatPos[idx * 3 + 1] = y * 0.72;
        concatPos[idx * 3 + 2] = 0;

        const src = layer === 0 ? textures.rgbPatches : textures.irPatches;
        const cIdx = (gy * N + gx) * 3;
        aColor[idx * 3] = src[cIdx];
        aColor[idx * 3 + 1] = src[cIdx + 1];
        aColor[idx * 3 + 2] = src[cIdx + 2];

        aLayer[idx] = layer;
        aHeat[idx] = textures.heatMap[gy * N + gx];
        aGridUV[idx * 2] = gx;
        aGridUV[idx * 2 + 1] = gy;
      }
    }
  }

  // Focal query centers (the 4 pedestrian/cyclist thermal targets in 24x24 grid space)
  const focalQueries = [
    [9, 15],
    [11, 14],
    [14, 16],
    [6, 16],
  ];

  const patchGeo = new BufferGeometry();
  patchGeo.setAttribute("position", new Float32BufferAttribute(basePos, 3));
  patchGeo.setAttribute("aConcat", new Float32BufferAttribute(concatPos, 3));
  patchGeo.setAttribute("aColor", new Float32BufferAttribute(aColor, 3));
  patchGeo.setAttribute("aLayer", new Float32BufferAttribute(aLayer, 1));
  patchGeo.setAttribute("aHeat", new Float32BufferAttribute(aHeat, 1));
  patchGeo.setAttribute("aGridUV", new Float32BufferAttribute(aGridUV, 2));

  const patchUniforms = {
    uOpacity: { value: 0 },
    uSplit: { value: 0 },
    uConcat: { value: 0 },
    uCollapse: { value: 0 },
    uFusedMix: { value: 0 },
    uRadius: { value: 0 },
    uAttnActive: { value: 0 },
    uTime: { value: 0 },
    uPx: { value: 1 },
  };

  const patchMat = new ShaderMaterial({
    uniforms: patchUniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 aConcat;
      attribute vec3 aColor;
      attribute float aLayer;
      attribute float aHeat;
      attribute vec2 aGridUV;

      uniform float uSplit, uConcat, uCollapse, uFusedMix, uRadius, uAttnActive, uTime, uPx;
      varying vec3 vCol;
      varying float vAlpha;
      varying float vFocus;

      float distToFoci(vec2 uv) {
        float d = 99.0;
        d = min(d, length(uv - vec2(9.0, 15.0)));
        d = min(d, length(uv - vec2(11.0, 14.0)));
        d = min(d, length(uv - vec2(14.0, 16.0)));
        d = min(d, length(uv - vec2(6.0, 16.0)));
        return d;
      }

      void main() {
        // Interpolate Z split (Act 03), then Concatenation (Act 04), then Collapse 2N->N (Act 05)
        vec3 aligned = vec3(position.x, position.y, position.z * uSplit * (1.0 - uCollapse));
        vec3 pos = mix(aligned, aConcat, uConcat);

        // Subtle breathing Z wave
        float wave = sin(aGridUV.x * 0.35 + aGridUV.y * 0.25 + uTime * 1.4) * 0.035 * uSplit * (1.0 - uCollapse);
        pos.z += wave;

        float dFocus = distToFoci(aGridUV);
        float inCone = uAttnActive * (1.0 - smoothstep(uRadius - 0.35, uRadius + 0.45, dFocus));
        vFocus = inCone;

        vec3 rgbTint = mix(vec3(0.14, 0.42, 0.65), vec3(0.22, 0.74, 0.97), 0.35 + length(aColor) * 0.75);
        vec3 irTint  = mix(vec3(0.32, 0.12, 0.08), vec3(1.0, 0.48, 0.14), 0.25 + aHeat * 1.25);
        irTint = mix(irTint, vec3(1.0, 0.88, 0.48), smoothstep(0.55, 0.95, aHeat));

        vec3 baseC = aLayer < 0.5 ? rgbTint : irTint;
        // Highlight nodes inside active local cross-attention neighborhood N_r(u)
        baseC = mix(baseC, vec3(1.0, 0.86, 0.45), inCone * (aLayer > 0.5 ? 0.75 : 0.35));
        // Transition to unified teal Z_fused upon 2N -> N collapse
        vec3 fusedC = mix(vec3(0.10, 0.52, 0.56), vec3(0.18, 0.92, 0.82), 0.3 + aHeat * 0.85);
        fusedC = mix(fusedC, vec3(0.92, 1.0, 0.96), smoothstep(0.55, 0.95, aHeat));
        vCol = mix(baseC, fusedC, uFusedMix);

        // Hide lower IR layer cleanly once merged into single N=576 layer
        float layerVis = aLayer > 0.5 ? (1.0 - smoothstep(0.65, 1.0, uCollapse)) : 1.0;
        vAlpha = (0.38 + 0.48 * max(aHeat, length(aColor) * 0.6) + 0.35 * inCone) * layerVis;

        vec4 mv = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mv;
        float sz = (14.0 + 9.0 * aHeat + 8.0 * inCone) * (1.0 - 0.22 * uConcat);
        gl_PointSize = max(2.0, sz * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vCol;
      varying float vAlpha;
      varying float vFocus;
      void main() {
        vec2 q = abs(gl_PointCoord - 0.5) * 2.0;
        float box = max(q.x, q.y);
        if (box > 0.92) discard;
        float edge = 1.0 - smoothstep(0.72, 0.92, box);
        float core = exp(-dot(q, q) * 2.2) * 0.55 + 0.45;
        float a = edge * vAlpha * uOpacity;
        gl_FragColor = vec4(vCol * (core + vFocus * 0.5), a);
      }
    `,
  });

  const patchPoints = new Points(patchGeo, patchMat);
  patchPoints.frustumCulled = false;
  group.add(patchPoints);

  // --- 2. Vertical Spatial Registration Rails (Act 03) ---
  const railPos = [];
  for (let gy = 2; gy < N; gy += 4) {
    for (let gx = 2; gx < N; gx += 4) {
      const x = (gx - (N - 1) / 2) * step;
      const y = ((N - 1) / 2 - gy) * step;
      railPos.push(x, y, 1.35, x, y, -1.35);
    }
  }
  const railGeo = new BufferGeometry();
  railGeo.setAttribute("position", new Float32BufferAttribute(railPos, 3));
  const railUniforms = { uOpacity: { value: 0 }, uSplit: { value: 0 } };
  const railMat = new ShaderMaterial({
    uniforms: railUniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      uniform float uSplit;
      void main() {
        vec3 p = vec3(position.x, position.y, position.z * uSplit);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4(0.35, 0.72, 0.95, uOpacity * 0.28);
      }
    `,
  });
  const rails = new LineSegments(railGeo, railMat);
  group.add(rails);

  // --- 3. Act 04 Crimson O(4N^2) Quadratic Concatenation Attention Web ---
  const rng = createSceneRandom(2026);
  const webLineCount = 460;
  const webPos = new Float32Array(webLineCount * 6);
  const webPhase = new Float32Array(webLineCount * 2);
  for (let i = 0; i < webLineCount; i++) {
    const a = (rng() * totalPatches) | 0;
    const b = (rng() * totalPatches) | 0;
    webPos[i * 6] = concatPos[a * 3];
    webPos[i * 6 + 1] = concatPos[a * 3 + 1];
    webPos[i * 6 + 2] = (rng() - 0.5) * 0.25;
    webPos[i * 6 + 3] = concatPos[b * 3];
    webPos[i * 6 + 4] = concatPos[b * 3 + 1];
    webPos[i * 6 + 5] = (rng() - 0.5) * 0.25;
    webPhase[i * 2] = 0;
    webPhase[i * 2 + 1] = 1;
  }
  const webGeo = new BufferGeometry();
  webGeo.setAttribute("position", new Float32BufferAttribute(webPos, 3));
  webGeo.setAttribute("aT", new Float32BufferAttribute(webPhase, 1));
  const webUniforms = { uOpacity: { value: 0 }, uTime: { value: 0 } };
  const webMat = new ShaderMaterial({
    uniforms: webUniforms,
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
        float pulse = 0.45 + 0.55 * sin(vT * 12.0 - uTime * 7.5);
        gl_FragColor = vec4(0.98, 0.22, 0.24, uOpacity * 0.34 * pulse);
      }
    `,
  });
  const quadWeb = new LineSegments(webGeo, webMat);
  group.add(quadWeb);

  // --- 4. Act 05 Multi-Scale Local Cross-Attention Light Cones (r=1 -> r=2 -> r=3) ---
  const maxConeSegs = 600;
  const conePositions = new Float32Array(maxConeSegs * 6);
  const coneProgress = new Float32Array(maxConeSegs * 2);
  const coneGeo = new BufferGeometry();
  coneGeo.setAttribute("position", new BufferAttribute(conePositions, 3).setUsage(DynamicDrawUsage));
  coneGeo.setAttribute("aT", new BufferAttribute(coneProgress, 1).setUsage(DynamicDrawUsage));
  const coneUniforms = { uOpacity: { value: 0 }, uTime: { value: 0 } };
  const coneMat = new ShaderMaterial({
    uniforms: coneUniforms,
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
        // Thermal energy packets flowing UPWARD from IR (vT=0) to RGB Query (vT=1)
        float flow = fract(vT * 2.0 - uTime * 1.45);
        float df = (flow - 0.5) * 4.5;
        float beam = 0.25 + 0.95 * exp(-(df * df));
        vec3 col = mix(vec3(1.0, 0.45, 0.12), vec3(0.22, 0.92, 0.85), vT);
        gl_FragColor = vec4(col, uOpacity * 0.65 * beam);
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
          const dist = Math.hypot(dx, dy);
          if (dist > radius + 0.05) continue;
          const nx = qx + dx;
          const ny = qy + dy;
          if (nx < 0 || nx >= N || ny < 0 || ny >= N) continue;
          if (seg >= maxConeSegs) break;
          const botX = (nx - (N - 1) / 2) * step;
          const botY = ((N - 1) / 2 - ny) * step;
          const o = seg * 6;
          // From IR bottom (aT=0) to RGB top (aT=1)
          conePositions[o] = botX;
          conePositions[o + 1] = botY;
          conePositions[o + 2] = -zHalf;
          conePositions[o + 3] = topX;
          conePositions[o + 4] = topY;
          conePositions[o + 5] = zHalf;
          coneProgress[seg * 2] = 0;
          coneProgress[seg * 2 + 1] = 1;
          seg++;
        }
      }
    }
    coneGeo.setDrawRange(0, seg * 2);
    coneGeo.attributes.position.needsUpdate = true;
    coneGeo.attributes.aT.needsUpdate = true;
  }

  let lastConeKey = "";

  function update(pageT, elapsed, pixelRatio, vh) {
    // Active across Act 03 (22.0), Act 04 (32.5), Act 05 (42.5 -> 59.5)
    const vis = timeEnvelope(pageT, 21.8, 23.4, 58.6, 60.4);
    group.visible = vis > 0.002;
    if (!group.visible) return;

    patchUniforms.uTime.value = elapsed;
    patchUniforms.uOpacity.value = easings.smooth(vis);
    patchUniforms.uPx.value = (vh / 860) * pixelRatio;

    // Act 03: Split apart along Z
    const split = easings.inOut3(timeProgress(pageT, 22.4, 26.2));
    // Act 04: Flatten into 2N=1152 side-by-side concat sequence (32.8 -> 42.2)
    const concat = easings.inOut3(timeEnvelope(pageT, 32.8, 35.4, 41.2, 43.2));
    // Act 05: Vertical 2N -> N collapse (55.2 -> 58.2)
    const collapse = easings.inOut3(timeProgress(pageT, 55.2, 58.0));

    patchUniforms.uSplit.value = split;
    patchUniforms.uConcat.value = concat;
    patchUniforms.uCollapse.value = collapse;
    patchUniforms.uFusedMix.value = easings.smooth(timeProgress(pageT, 54.8, 57.6));

    // Registration rails visible in Act 03 only
    railUniforms.uSplit.value = split;
    railUniforms.uOpacity.value = timeEnvelope(pageT, 24.0, 26.5, 31.8, 33.4) * patchUniforms.uOpacity.value;

    // Act 04 crimson O(4N^2) web
    webUniforms.uTime.value = elapsed;
    webUniforms.uOpacity.value = timeEnvelope(pageT, 34.4, 36.2, 41.0, 42.4) * patchUniforms.uOpacity.value;

    // Act 05 Multi-scale Local Cross-Attention radius progression r=1 -> r=2 -> r=3
    const attnEnv = timeEnvelope(pageT, 43.6, 44.8, 55.0, 56.6);
    const rStage =
      pageT < 47.5
        ? lerp(0.5, 1.1, easings.out3(timeProgress(pageT, 44.0, 46.2)))
        : pageT < 51.0
          ? lerp(1.1, 2.15, easings.inOut2(timeProgress(pageT, 47.5, 49.6)))
          : lerp(2.15, 3.2, easings.inOut2(timeProgress(pageT, 51.0, 53.4)));

    patchUniforms.uAttnActive.value = attnEnv;
    patchUniforms.uRadius.value = rStage;

    coneUniforms.uTime.value = elapsed;
    coneUniforms.uOpacity.value = attnEnv * (1 - collapse * 0.85) * patchUniforms.uOpacity.value;
    localCones.visible = coneUniforms.uOpacity.value > 0.01;

    if (localCones.visible) {
      const zHalf = 1.35 * split * (1 - collapse);
      const key = `${rStage.toFixed(2)}|${zHalf.toFixed(2)}`;
      if (key !== lastConeKey) {
        lastConeKey = key;
        rebuildCones(rStage, zHalf);
      }
    }
  }

  return { group, update };
}
