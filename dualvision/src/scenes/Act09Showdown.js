import {
  AdditiveBlending,
  BufferGeometry,
  CanvasTexture,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Line,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Points,
  ShaderMaterial,
  Vector3,
} from "../lib/three.js";
import { DV500_CURVES } from "../timeline.js";
import { TAU, createSceneRandom, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Build a crisp CanvasTexture for Paper Fig. 7 real-case 3D holographic showdown cards
function makeCaseCardTexture(title, question, llavaAns, dvAns, accentHex, shapeType) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 320;
  const ctx = c.getContext("2d");

  ctx.fillStyle = "#0b0f17";
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 504, 312);

  // Mini degraded illustration strip on left
  ctx.fillStyle = "#111827";
  ctx.fillRect(20, 20, 150, 120);
  if (shapeType === "bins") {
    ctx.fillStyle = "#16a34a";
    ctx.fillRect(52, 56, 34, 64);
    ctx.fillRect(96, 62, 34, 58);
    ctx.fillStyle = "rgba(8, 10, 16, 0.62)"; // darkness veil
    ctx.fillRect(20, 20, 150, 120);
  } else {
    // Blue & yellow fishing boats in fog
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(38, 84, 110, 24);
    ctx.fillStyle = "#facc15";
    ctx.fillRect(58, 62, 56, 22);
    ctx.fillStyle = "rgba(180, 192, 205, 0.58)"; // fog veil
    ctx.fillRect(20, 20, 150, 120);
  }

  ctx.fillStyle = "#ff6a1a";
  ctx.font = "bold 16px Menlo, monospace";
  ctx.fillText(title, 188, 44);

  ctx.fillStyle = "#e6eaf2";
  ctx.font = "15px -apple-system, sans-serif";
  ctx.fillText(question, 188, 78);

  // LLaVA-1.5 Fail box
  ctx.fillStyle = "rgba(239, 68, 68, 0.16)";
  ctx.fillRect(20, 162, 472, 60);
  ctx.fillStyle = "#f87171";
  ctx.font = "bold 15px Menlo, monospace";
  ctx.fillText("✗ LLaVA-1.5 (2N Finetuned):", 34, 186);
  ctx.fillStyle = "#fecaca";
  ctx.font = "14px -apple-system, sans-serif";
  ctx.fillText(llavaAns, 34, 210);

  // DUALVISION Pass box
  ctx.fillStyle = "rgba(45, 212, 191, 0.16)";
  ctx.fillRect(20, 236, 472, 64);
  ctx.fillStyle = "#2dd4bf";
  ctx.font = "bold 15px Menlo, monospace";
  ctx.fillText("✓ DUALVISION (N Fused):", 34, 260);
  ctx.fillStyle = "#ccfbf1";
  ctx.font = "14px -apple-system, sans-serif";
  ctx.fillText(dvAns, 34, 284);

  return new CanvasTexture(c);
}

// Acts 09 & 10 (160s -> 195s):
// - Act 09: Left Fig. 7 3D Holographic Flip Cards + Right DV-500 3D Multi-Degradation Curves
// - Act 10: 900 Dual-Spectrum Particles Converging into Rotating 3D DUALVISION Prism Emblem
export function createShowdownAndFinaleScene() {
  const group = new Group();
  const showdownGroup = new Group();
  const finaleGroup = new Group();
  group.add(showdownGroup, finaleGroup);

  // --- 1. Left: Two Paper Fig. 7 Real-Case 3D Flip Cards ---
  const card1Tex = makeCaseCardTexture(
    "FIG.7 CASE A · DARKNESS",
    "Are the wheelie bins green?",
    "No, the wheelie bins are blue...",
    "Yes, the wheelie bins are green.",
    "#2dd4bf",
    "bins",
  );
  const card2Tex = makeCaseCardTexture(
    "FIG.7 CASE B · FOG",
    "Are the boats blue & yellow?",
    "No, the boats are red and white...",
    "Yes, fishing boats are blue & yellow.",
    "#38bdf8",
    "boats",
  );

  const card1Mat = new MeshBasicMaterial({ map: card1Tex, transparent: true, opacity: 0, side: DoubleSide });
  const card2Mat = new MeshBasicMaterial({ map: card2Tex, transparent: true, opacity: 0, side: DoubleSide });
  const card1 = new Mesh(new PlaneGeometry(3.2, 2.0), card1Mat);
  const card2 = new Mesh(new PlaneGeometry(3.2, 2.0), card2Mat);
  card1.position.set(-3.35, 1.15, 0.4);
  card2.position.set(-3.35, -1.15, 0.4);
  showdownGroup.add(card1, card2);

  // --- 2. Right: Three Stacked DV-500 3D Benchmark Curves (Darkness / Blur / Fog) ---
  const panels = [
    { key: "darkness", yOff: 1.55, title: "DARKNESS", dvEnd: "86.57%" },
    { key: "blur", yOff: 0.0, title: "BLUR", dvEnd: "82.57%" },
    { key: "fog", yOff: -1.55, title: "FOG", dvEnd: "80.76%" },
  ];
  const panelW = 3.6;
  const panelH = 1.15;
  const xCenter = 2.05;
  const mapY = (acc, yOff) => yOff + ((acc - 52) / (92 - 52) - 0.5) * panelH;

  const seriesMeta = [
    { key: "dualvision", color: 0x2dd4bf, z: 0.2 },
    { key: "irOnly", color: 0xff9f43, z: 0.08 },
    { key: "rgbOnly", color: 0x38bdf8, z: -0.02 },
    { key: "opus4", color: 0xef4444, z: -0.12 },
  ];

  const curveMats = [];
  const anchors = [];

  for (const panel of panels) {
    const data = DV500_CURVES[panel.key];
    const x0 = xCenter - panelW / 2;
    const x1 = xCenter + panelW / 2;
    const gPts = [];
    for (const acc of [60, 75, 90]) {
      const y = mapY(acc, panel.yOff);
      gPts.push(x0, y, -0.2, x1, y, -0.2);
    }
    gPts.push(x0, panel.yOff - panelH / 2, -0.2, x0, panel.yOff + panelH / 2, -0.2);
    const gGeo = new BufferGeometry();
    gGeo.setAttribute("position", new Float32BufferAttribute(gPts, 3));
    const gMat = new LineBasicMaterial({ color: 0x3a465c, transparent: true, opacity: 0 });
    showdownGroup.add(new LineSegments(gGeo, gMat));
    curveMats.push({ mat: gMat, base: 0.42 });

    for (const s of seriesMeta) {
      const vals = data[s.key];
      const pts = [];
      for (let i = 0; i < vals.length; i++) {
        pts.push(lerp(x0 + 0.08, x1 - 0.08, i / (vals.length - 1)), mapY(vals[i], panel.yOff), s.z);
      }
      const geo = new BufferGeometry();
      geo.setAttribute("position", new Float32BufferAttribute(pts, 3));
      const mat = new LineBasicMaterial({
        color: s.color,
        transparent: true,
        opacity: 0,
        blending: AdditiveBlending,
      });
      showdownGroup.add(new Line(geo, mat));
      curveMats.push({ mat, base: s.key === "dualvision" ? 1.0 : 0.68 });
    }

    anchors.push({
      id: `s-${panel.key}`,
      k: panel.title,
      v: `DV ${panel.dvEnd} vs RGB ${data.rgbOnly[4].toFixed(1)}%`,
      pos: new Vector3(x1 + 0.95, panel.yOff + 0.12, 0.2),
    });
  }

  // --- 3. Act 10: 900 Dual-Spectrum Particles Converging into Rotating 3D Prism Emblem ---
  const rng = createSceneRandom(2604);
  const pTotal = 900;
  const startPos = new Float32Array(pTotal * 3);
  const targetPos = new Float32Array(pTotal * 3);
  const cols = new Float32Array(pTotal * 3);

  for (let i = 0; i < pTotal; i++) {
    // Wide scattered burst origin
    const r0 = rng.range(4.5, 11.0);
    const th = rng() * TAU;
    const ph = rng.range(-1.2, 1.2);
    startPos[i * 3] = Math.cos(th) * r0;
    startPos[i * 3 + 1] = Math.sin(ph) * r0 * 0.6;
    startPos[i * 3 + 2] = Math.sin(th) * r0 * 0.5;

    // Target: interlocking RGB Cyan & IR Amber spectral rings
    const isRgbRing = i % 2 === 0;
    const a = ((i / pTotal) * TAU * 3) + rng.range(-0.08, 0.08);
    const rad = 1.75 + rng.range(-0.14, 0.14);
    targetPos[i * 3] = (isRgbRing ? -0.78 : 0.78) + Math.cos(a) * rad;
    targetPos[i * 3 + 1] = Math.sin(a) * rad;
    targetPos[i * 3 + 2] = (isRgbRing ? 0.18 : -0.18) + rng.range(-0.08, 0.08);

    cols[i * 3] = isRgbRing ? 0.22 : 1.0;
    cols[i * 3 + 1] = isRgbRing ? 0.78 : 0.45;
    cols[i * 3 + 2] = isRgbRing ? 0.98 : 0.12;
  }

  const finGeo = new BufferGeometry();
  finGeo.setAttribute("position", new Float32BufferAttribute(targetPos, 3));
  finGeo.setAttribute("aStart", new Float32BufferAttribute(startPos, 3));
  finGeo.setAttribute("aCol", new Float32BufferAttribute(cols, 3));
  const finU = { uOpacity: { value: 0 }, uConverge: { value: 0 }, uTime: { value: 0 }, uPx: { value: 1 } };
  const finMat = new ShaderMaterial({
    uniforms: finU,
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    vertexShader: `
      attribute vec3 aStart, aCol;
      uniform float uConverge, uTime, uPx;
      varying vec3 vCol;
      void main() {
        vec3 p = mix(aStart, position, uConverge);
        float c = cos(uTime * 0.22);
        float s = sin(uTime * 0.22);
        p.xz = mat2(c, -s, s, c) * p.xz;
        float overlap = smoothstep(0.65, 1.0, uConverge) * (1.0 - smoothstep(0.0, 0.95, abs(position.x)));
        vCol = mix(aCol, vec3(0.18, 0.96, 0.85), overlap);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = max(2.2, 14.0 * uPx / max(1.0, -mv.z));
      }
    `,
    fragmentShader: `
      uniform float uOpacity;
      varying vec3 vCol;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float d = length(q) * 2.0;
        float a = exp(-d * d * 4.2) * (1.0 - smoothstep(0.85, 1.0, d)) * uOpacity;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vCol * 1.25, a);
      }
    `,
  });
  finaleGroup.add(new Points(finGeo, finMat));

  function update(pageT, elapsed, pixelRatio, vh) {
    const showVis = timeEnvelope(pageT, 159.8, 161.6, 180.6, 182.2);
    showdownGroup.visible = showVis > 0.002;
    const showOp = easings.smooth(showVis);
    if (showdownGroup.visible) {
      const flip1 = easings.out3(timeProgress(pageT, 160.5, 163.2));
      const flip2 = easings.out3(timeProgress(pageT, 162.5, 165.2));
      card1.rotation.y = lerp(Math.PI * 0.5, 0.14, flip1);
      card2.rotation.y = lerp(Math.PI * 0.5, 0.14, flip2);
      card1Mat.opacity = showOp * flip1;
      card2Mat.opacity = showOp * flip2;

      const curveIn = easings.out3(timeProgress(pageT, 164.0, 167.5));
      for (const item of curveMats) item.mat.opacity = item.base * showOp * curveIn;
    }

    const finVis = timeProgress(pageT, 181.8, 183.8);
    finaleGroup.visible = finVis > 0.002;
    finU.uOpacity.value = easings.smooth(finVis);
    finU.uConverge.value = easings.inOut3(timeProgress(pageT, 182.2, 189.0));
    finU.uTime.value = elapsed;
    finU.uPx.value = (vh / 860) * pixelRatio;

    return { showOp: showOp * timeProgress(pageT, 165.0, 167.5), finOp: finU.uOpacity.value };
  }

  return { group, anchors, update };
}
