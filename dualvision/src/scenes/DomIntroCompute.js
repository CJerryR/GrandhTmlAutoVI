import {
  AdditiveBlending,
  BufferGeometry,
  Float32BufferAttribute,
  Points,
  ShaderMaterial,
} from "../lib/three.js";
import { clamp01, createSceneRandom, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Act 01 Opening (0.0s -> 12.5s): MotionHarness-style Live DOM Visual Computation
// Includes LIVE aligned RGB (degrading in real time) vs LWIR Thermal street viewports right above the 16-dim feature heat rows!
export function createDomIntroCompute(hostEl, streetTextures) {
  const rng = createSceneRandom(2604);
  const promptTextEn = "Are any people visible ahead? What color is the roadside bin?";
  const promptTextZh = "前方街道上能看到行人吗？路边的垃圾桶是什么颜色？";
  let locale = "zh-CN";

  hostEl.innerHTML = `
    <div class="dom-intro-inner">
      <div class="di-head">
        <span class="di-k">TO MLLM · REAL TASK INPUT</span>
        <span class="di-badge">CLIP ViT-L/14 · 336×336 → 24×24 = 576 TOKENS</span>
      </div>
      <div class="di-prompt" id="diPrompt"></div>

      <div class="di-visual-pair">
        <div class="di-vis-card cyan">
          <div class="di-vis-hdr">
            <span>RGB 336×336 (VISIBLE)</span>
            <span id="diRgbMode">CLEAN · 82.52%</span>
          </div>
          <div class="di-vis-frame">
            <canvas id="diRgbCanvas" width="320" height="150"></canvas>
            <div class="di-vis-tag" id="diRgbTag">✓ 4 People · Green Bin</div>
          </div>
        </div>
        <div class="di-vis-card amber">
          <div class="di-vis-hdr">
            <span>LWIR 336×336 (THERMAL IR)</span>
            <span>UNAFFECTED · 77.76% CAP</span>
          </div>
          <div class="di-vis-frame">
            <canvas id="diIrCanvas" width="320" height="150"></canvas>
            <div class="di-vis-tag amber">✓ 4 Heat Targets · ✗ Color Lost</div>
          </div>
        </div>
      </div>

      <div class="di-grid">
        <div class="di-col" id="diRgbCol">
          <div class="di-col-title cyan">Z_RGB ∈ ℝ⁵⁷⁶ˣ¹⁰²⁴ (16 DIMS) <span id="diRgbStat">82.52%</span></div>
          <div class="di-heat-rows" id="diRgbRows"></div>
        </div>
        <div class="di-col" id="diIrCol">
          <div class="di-col-title amber">Z_IR ∈ ℝ⁵⁷⁶ˣ¹⁰²⁴ (16 DIMS) <span id="diIrStat">77.76%</span></div>
          <div class="di-heat-rows" id="diIrRows"></div>
        </div>
      </div>

      <div class="di-math-bar" id="diMathBar">
        <div class="di-math-item bad">
          <span>NAÏVE CONCAT</span>
          <b>2N = 1,152 → O(4N²) · 0/13 WINS</b>
        </div>
        <div class="di-math-arrow">→</div>
        <div class="di-math-item good">
          <span>DUALVISION LOCAL xATTN</span>
          <b>N = 576 · -75% ATTN · +0.7% PARAMS</b>
        </div>
      </div>
    </div>
  `;

  const promptEl = hostEl.querySelector("#diPrompt");
  const rgbRowsEl = hostEl.querySelector("#diRgbRows");
  const irRowsEl = hostEl.querySelector("#diIrRows");
  const rgbStatEl = hostEl.querySelector("#diRgbStat");
  const rgbModeEl = hostEl.querySelector("#diRgbMode");
  const rgbTagEl = hostEl.querySelector("#diRgbTag");
  const mathBarEl = hostEl.querySelector("#diMathBar");
  const rgbCan = hostEl.querySelector("#diRgbCanvas");
  const irCan = hostEl.querySelector("#diIrCanvas");
  const rgbCtx = rgbCan.getContext("2d");
  const irCtx = irCan.getContext("2d");

  const srcRgbImg = streetTextures?.rgbTex?.image;
  const srcIrImg = streetTextures?.irTex?.image;

  // Draw static crisp IR preview once + 24x24 subtle patch grid overlay
  function drawIrPreview() {
    if (!srcIrImg) return;
    irCtx.clearRect(0, 0, 320, 150);
    // Crop middle-lower street band where people, car & bin are prominent
    irCtx.drawImage(srcIrImg, 0, 180, 512, 240, 0, 0, 320, 150);
    irCtx.strokeStyle = "rgba(255, 106, 26, 0.22)";
    irCtx.lineWidth = 1;
    for (let x = 0; x <= 320; x += 20) {
      irCtx.beginPath();
      irCtx.moveTo(x, 0);
      irCtx.lineTo(x, 150);
      irCtx.stroke();
    }
    for (let y = 0; y <= 150; y += 20) {
      irCtx.beginPath();
      irCtx.moveTo(0, y);
      irCtx.lineTo(320, y);
      irCtx.stroke();
    }
  }
  drawIrPreview();

  let lastDegBucket = -1;
  function drawRgbPreview(deg) {
    if (!srcRgbImg) return;
    const bucket = Math.round(deg * 30);
    if (bucket === lastDegBucket) return;
    lastDegBucket = bucket;

    rgbCtx.save();
    rgbCtx.clearRect(0, 0, 320, 150);
    rgbCtx.filter = deg > 0.05 ? `blur(${(deg * 5.5).toFixed(1)}px) brightness(${(1 - deg * 0.52).toFixed(2)})` : "none";
    rgbCtx.drawImage(srcRgbImg, 0, 180, 512, 240, 0, 0, 320, 150);
    rgbCtx.restore();

    // Volumetric fog veil
    if (deg > 0.1) {
      rgbCtx.fillStyle = `rgba(176, 190, 206, ${(deg * 0.72).toFixed(2)})`;
      rgbCtx.fillRect(0, 0, 320, 150);
    }
    // Subtle 24x24 patch grid
    rgbCtx.strokeStyle = "rgba(56, 189, 248, 0.22)";
    rgbCtx.lineWidth = 1;
    for (let x = 0; x <= 320; x += 20) {
      rgbCtx.beginPath();
      rgbCtx.moveTo(x, 0);
      rgbCtx.lineTo(x, 150);
      rgbCtx.stroke();
    }
  }
  drawRgbPreview(0);

  // Build 6 representative token rows × 16 dimensions each
  const rgbRowMeta = ["P[09,15] Person", "P[11,14] Cyclist", "P[14,16] CarHood", "P[04,16] GreenBin", "P[02,04] Lamp", "P[18,08] Road"];
  const buildHeatRows = (container, isIR) => {
    const rows = [];
    for (let r = 0; r < 6; r++) {
      const rowEl = document.createElement("div");
      rowEl.className = "di-row";
      const lbl = document.createElement("span");
      lbl.className = "di-row-lbl";
      lbl.textContent = rgbRowMeta[r];
      rowEl.appendChild(lbl);
      const cells = [];
      for (let d = 0; d < 16; d++) {
        const val = clamp01(rng.gauss() * 0.42, -0.98, 0.98);
        const c = document.createElement("i");
        c.textContent = (val < 0 ? "-" : "+") + Math.abs(val).toFixed(1).slice(1);
        const isHotTarget = isIR && r < 3;
        if (val >= 0) {
          c.style.background = isHotTarget
            ? `rgba(255, 106, 26, ${0.28 + 0.7 * val})`
            : isIR
              ? `rgba(148, 163, 184, ${0.14 + 0.45 * val})`
              : `rgba(56, 189, 248, ${0.18 + 0.72 * val})`;
        } else {
          c.style.background = `rgba(71, 85, 105, ${0.18 + 0.42 * -val})`;
        }
        rowEl.appendChild(c);
        cells.push(c);
      }
      container.appendChild(rowEl);
      rows.push({ rowEl, cells });
    }
    return rows;
  };

  const rgbRows = buildHeatRows(rgbRowsEl, false);
  const irRows = buildHeatRows(irRowsEl, true);

  // 3D Shatter Bridge Particles (DOM -> 3D space burst at 10.0s -> 12.6s)
  const pCount = 360;
  const startP = new Float32Array(pCount * 3);
  const endP = new Float32Array(pCount * 3);
  const pCol = new Float32Array(pCount * 3);
  for (let i = 0; i < pCount; i++) {
    const isIR = i >= pCount / 2;
    startP[i * 3] = (isIR ? 1.9 : -1.9) + rng.range(-1.8, 1.8);
    startP[i * 3 + 1] = rng.range(-1.1, 0.9);
    startP[i * 3 + 2] = 2.2;
    endP[i * 3] = rng.range(-4.5, 4.5);
    endP[i * 3 + 1] = rng.range(-1.4, 2.2);
    endP[i * 3 + 2] = rng.range(-9.0, -1.5);
    pCol[i * 3] = isIR ? 1.0 : 0.22;
    pCol[i * 3 + 1] = isIR ? 0.46 : 0.78;
    pCol[i * 3 + 2] = isIR ? 0.14 : 0.98;
  }
  const shatterGeo = new BufferGeometry();
  shatterGeo.setAttribute("position", new Float32BufferAttribute(startP, 3));
  shatterGeo.setAttribute("aEnd", new Float32BufferAttribute(endP, 3));
  shatterGeo.setAttribute("aCol", new Float32BufferAttribute(pCol, 3));
  const shatterU = { uProg: { value: 0 }, uOpacity: { value: 0 }, uPx: { value: 1 } };
  const shatterPoints = new Points(
    shatterGeo,
    new ShaderMaterial({
      uniforms: shatterU,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
      vertexShader: `
        attribute vec3 aEnd, aCol;
        uniform float uProg, uPx;
        varying vec3 vCol;
        void main() {
          vec3 p = mix(position, aEnd, uProg);
          p.y += sin(uProg * 3.14159) * 0.85;
          vCol = aCol;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = max(2.0, 15.0 * uPx / max(1.0, -mv.z));
        }
      `,
      fragmentShader: `
        uniform float uOpacity;
        varying vec3 vCol;
        void main() {
          vec2 q = gl_PointCoord - 0.5;
          float d = length(q) * 2.0;
          float a = exp(-d * d * 4.0) * (1.0 - smoothstep(0.82, 1.0, d)) * uOpacity;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vCol * 1.25, a);
        }
      `,
    }),
  );
  shatterPoints.frustumCulled = false;

  function update(pageT, pixelRatio, vh) {
    const domVis = timeEnvelope(pageT, 0.0, 0.4, 10.2, 11.6);
    hostEl.style.opacity = String(easings.smooth(domVis));
    hostEl.style.visibility = domVis > 0.01 ? "visible" : "hidden";

    if (domVis > 0.01) {
      const fullPrompt = locale === "en" ? promptTextEn : promptTextZh;
      const chars = Math.floor(timeProgress(pageT, 0.2, 3.0) * fullPrompt.length);
      promptEl.textContent = fullPrompt.slice(0, chars) + (chars < fullPrompt.length ? "▌" : "");

      const rowProg = timeProgress(pageT, 2.2, 5.6);
      const degCrash = easings.inOut2(timeProgress(pageT, 5.6, 9.6));
      drawRgbPreview(degCrash);

      rgbRows.forEach((r, idx) => {
        const p = clamp01(rowProg * 2.2 - idx * 0.16);
        r.rowEl.style.opacity = String(p * (1 - degCrash * 0.55));
        r.rowEl.style.filter = degCrash > 0.1 ? `blur(${(degCrash * 2.0).toFixed(1)}px)` : "";
      });
      irRows.forEach((r, idx) => {
        const p = clamp01(rowProg * 2.2 - idx * 0.16);
        r.rowEl.style.opacity = String(p);
      });

      const liveAcc = lerp(82.52, 63.0, degCrash).toFixed(2);
      rgbStatEl.textContent = degCrash > 0.15 ? `${liveAcc}% ↓` : `82.52%`;
      rgbStatEl.style.color = degCrash > 0.35 ? "#ef4444" : "#38bdf8";
      rgbModeEl.textContent = degCrash > 0.35 ? `FOG / BLUR · ${liveAcc}%` : `CLEAN · 82.52%`;
      rgbModeEl.style.color = degCrash > 0.35 ? "#f87171" : "#38bdf8";
      rgbTagEl.textContent = degCrash > 0.45 ? "✗ Pedestrians Lost in Fog" : "✓ 4 People · Green Bin";
      rgbTagEl.className = degCrash > 0.45 ? "di-vis-tag red" : "di-vis-tag";

      const mathOp = easings.out3(timeProgress(pageT, 6.0, 7.2));
      mathBarEl.style.opacity = String(mathOp);

      const shatterScale = 1 + 0.08 * timeProgress(pageT, 10.2, 11.6);
      hostEl.style.transform = `scale(${shatterScale.toFixed(3)})`;
    }

    const sEnv = timeEnvelope(pageT, 10.0, 10.6, 12.0, 12.8);
    shatterPoints.visible = sEnv > 0.005;
    shatterU.uOpacity.value = easings.smooth(sEnv);
    shatterU.uProg.value = easings.inOut3(timeProgress(pageT, 10.1, 12.5));
    shatterU.uPx.value = (vh / 860) * pixelRatio;
  }

  return {
    shatterPoints,
    setLocale(loc) {
      locale = loc === "en" ? "en" : "zh-CN";
    },
    update,
  };
}
