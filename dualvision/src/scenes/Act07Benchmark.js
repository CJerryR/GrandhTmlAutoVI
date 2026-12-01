import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Points,
  ShaderMaterial,
  Vector3,
} from "../lib/three.js";
import { DV500_CURVES } from "../timeline.js";
import { TAU, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Act 07: DV-500 3D Multi-Degradation Benchmark Curves (Darkness / Blur / Fog) + DUALVISION Geometric Prism Finale
export function createBenchmarkAndFinaleScene() {
  const group = new Group();
  const chartGroup = new Group();
  const finaleGroup = new Group();
  group.add(chartGroup, finaleGroup);

  const panels = [
    { key: "darkness", xOff: -3.55, title: "DARKNESS", dvEnd: "86.57%" },
    { key: "blur", xOff: 0.0, title: "BLUR", dvEnd: "82.57%" },
    { key: "fog", xOff: 3.55, title: "FOG", dvEnd: "80.76%" },
  ];

  const panelW = 2.65;
  const panelH = 2.3;
  const minAcc = 52;
  const maxAcc = 92;
  const mapY = (acc) => ((acc - minAcc) / (maxAcc - minAcc) - 0.5) * panelH;

  const seriesMeta = [
    { key: "dualvision", color: 0x2dd4bf, z: 0.18 },
    { key: "irOnly", color: 0xff9f43, z: 0.06 },
    { key: "rgbOnly", color: 0x38bdf8, z: -0.04 },
    { key: "opus4", color: 0xef4444, z: -0.14 },
  ];

  const curveMaterials = [];
  const anchors = [];

  for (const panel of panels) {
    const data = DV500_CURVES[panel.key];
    // Panel frame & horizontal gridlines (60%, 70%, 80%, 90%)
    const gridPts = [];
    const x0 = panel.xOff - panelW / 2;
    const x1 = panel.xOff + panelW / 2;
    for (const acc of [60, 70, 80, 90]) {
      const y = mapY(acc);
      gridPts.push(x0, y, -0.22, x1, y, -0.22);
    }
    // Left & bottom axes
    gridPts.push(x0, -panelH / 2, -0.22, x0, panelH / 2, -0.22);
    gridPts.push(x0, -panelH / 2, -0.22, x1, -panelH / 2, -0.22);

    const gridGeo = new BufferGeometry();
    gridGeo.setAttribute("position", new Float32BufferAttribute(gridPts, 3));
    const gridMat = new LineBasicMaterial({ color: 0x3a465c, transparent: true, opacity: 0.45 });
    chartGroup.add(new LineSegments(gridGeo, gridMat));
    curveMaterials.push({ mat: gridMat, baseOpacity: 0.45 });

    // Curves
    for (const s of seriesMeta) {
      const vals = data[s.key];
      const pts = [];
      for (let i = 0; i < vals.length; i++) {
        const x = lerp(x0 + 0.08, x1 - 0.08, i / (vals.length - 1));
        pts.push(x, mapY(vals[i]), s.z);
      }
      const geo = new BufferGeometry();
      geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
      const mat = new LineBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: s.key === "dualvision" ? 1.0 : 0.72,
        blending: AdditiveBlending,
      });
      chartGroup.add(new Line(geo, mat));
      curveMaterials.push({ mat, baseOpacity: s.key === "dualvision" ? 1.0 : 0.72 });

      if (s.key === "dualvision") {
        // Endpoint glow anchor for DOM label
        anchors.push({
          id: `dv-${panel.key}`,
          title: panel.title,
          value: panel.dvEnd,
          rgbEnd: `${data.rgbOnly[4].toFixed(1)}%`,
          pos: new Vector3(panel.xOff, panelH / 2 + 0.34, 0.2),
        });
      }
    }
  }

  // --- Finale Dual-Spectrum Prism Emblem (79.0s -> 84.0s) ---
  const prismPts = [];
  const prismCols = [];
  const rings = 2;
  const perRing = 180;
  for (let rIdx = 0; rIdx < rings; rIdx++) {
    const cx = rIdx === 0 ? -0.95 : 0.95;
    const rad = 1.65;
    for (let i = 0; i < perRing; i++) {
      const a = (i / perRing) * TAU;
      prismPts.push(cx + Math.cos(a) * rad, Math.sin(a) * rad, (rIdx === 0 ? 0.12 : -0.12));
      if (rIdx === 0) {
        prismCols.push(0.22, 0.74, 0.97); // RGB cyan
      } else {
        prismCols.push(1.0, 0.42, 0.10); // IR amber
      }
    }
  }
  const finaleGeo = new BufferGeometry();
  finaleGeo.setAttribute("position", new Float32BufferAttribute(prismPts, 3));
  finaleGeo.setAttribute("aColor", new Float32BufferAttribute(prismCols, 3));
  const finaleUniforms = { uOpacity: { value: 0 }, uConverge: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } };
  const finaleMat = new ShaderMaterial({
    uniforms: finaleUniforms,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 aColor;
      uniform float uConverge, uTime, uPx;
      varying vec3 vCol;
      void main() {
        vec3 p = position;
        // Pull the two spectral rings inward toward unified overlap
        p.x *= mix(1.45, 0.72, uConverge);
        p.y += sin(p.x * 2.5 + uTime * 1.4) * 0.04;
        vCol = mix(aColor, vec3(0.18, 0.92, 0.82), smoothstep(0.65, 1.0, uConverge) * (1.0 - smoothstep(0.0, 1.1, abs(p.x))));
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(2.5, 16.0 * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.85, 1.0, d)) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol * 1.25, a);
      }
    `,
  });
  const finalePoints = new Points(finaleGeo, finaleMat);
  finaleGroup.add(finalePoints);

  function update(pageT, elapsed, pixelRatio, vh) {
    const chartVis = timeEnvelope(pageT, 70.6, 72.2, 78.4, 79.8);
    chartGroup.visible = chartVis > 0.002;
    const chartOp = easings.smooth(chartVis);
    if (chartGroup.visible) {
      for (const item of curveMaterials) {
        item.mat.opacity = item.baseOpacity * chartOp;
      }
      // Subtle lift-in
      chartGroup.position.y = lerp(-0.35, 0.15, easings.out3(timeProgress(pageT, 70.6, 73.0)));
    }

    const finVis = timeProgress(pageT, 78.8, 80.5);
    finaleGroup.visible = finVis > 0.002;
    finaleUniforms.uOpacity.value = easings.smooth(finVis);
    finaleUniforms.uConverge.value = easings.inOut3(timeProgress(pageT, 79.2, 82.6));
    finaleUniforms.uTime.value = elapsed;
    finaleUniforms.uPx.value = (vh / 860) * pixelRatio;

    return { chartOp, finOp: finaleUniforms.uOpacity.value };
  }

  return { group, anchors, update };
}
