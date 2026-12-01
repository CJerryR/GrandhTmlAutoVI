import {
  CanvasTexture,
  ClampToEdgeWrapping,
  DoubleSide,
  Group,
  LineBasicMaterial,
  LineSegments,
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector2,
} from "../lib/three.js";
import { clamp01, easings, lerp, timeEnvelope, timeProgress } from "../math.js";

// Generates a spatially aligned pair of 512x512 RGB street scene + Thermal IR heat-map textures
export function generateAlignedStreetTextures() {
  const size = 512;
  const rgbCanvas = document.createElement("canvas");
  const irCanvas = document.createElement("canvas");
  rgbCanvas.width = irCanvas.width = size;
  rgbCanvas.height = irCanvas.height = size;
  const rgb = rgbCanvas.getContext("2d");
  const ir = irCanvas.getContext("2d");

  // --- RGB Night/Dusk Urban Street ---
  const sky = rgb.createLinearGradient(0, 0, 0, size * 0.56);
  sky.addColorStop(0, "#0c1424");
  sky.addColorStop(0.65, "#192842");
  sky.addColorStop(1, "#293b55");
  rgb.fillStyle = sky;
  rgb.fillRect(0, 0, size, size * 0.58);

  // Distant buildings (left & right)
  rgb.fillStyle = "#121a28";
  rgb.fillRect(0, 120, 145, 180);
  rgb.fillRect(365, 105, 147, 195);
  rgb.fillStyle = "#182234";
  rgb.fillRect(145, 165, 75, 130);
  rgb.fillRect(295, 155, 72, 140);

  // Building windows (warm yellow/cool blue)
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 4; col++) {
      if ((row + col) % 3 !== 0) {
        rgb.fillStyle = (row * 3 + col) % 2 === 0 ? "rgba(255, 206, 118, 0.55)" : "rgba(120, 185, 255, 0.42)";
        rgb.fillRect(18 + col * 28, 140 + row * 28, 14, 16);
      }
      if ((row * 2 + col) % 3 !== 1) {
        rgb.fillStyle = (row + col) % 2 === 0 ? "rgba(255, 198, 105, 0.5)" : "rgba(130, 195, 255, 0.35)";
        rgb.fillRect(382 + col * 28, 126 + row * 28, 14, 16);
      }
    }
  }

  // Asphalt road & sidewalks
  const road = rgb.createLinearGradient(0, size * 0.56, 0, size);
  road.addColorStop(0, "#18202c");
  road.addColorStop(1, "#0d121a");
  rgb.fillStyle = road;
  rgb.fillRect(0, size * 0.56, size, size * 0.44);

  // Sidewalks
  rgb.fillStyle = "#242e3e";
  rgb.beginPath();
  rgb.moveTo(0, 290);
  rgb.lineTo(155, 290);
  rgb.lineTo(48, 512);
  rgb.lineTo(0, 512);
  rgb.closePath();
  rgb.fill();

  rgb.beginPath();
  rgb.moveTo(512, 290);
  rgb.lineTo(357, 290);
  rgb.lineTo(464, 512);
  rgb.lineTo(512, 512);
  rgb.closePath();
  rgb.fill();

  // Perspective lane dashes
  rgb.strokeStyle = "rgba(215, 226, 240, 0.45)";
  rgb.lineWidth = 3;
  rgb.setLineDash([18, 16]);
  rgb.beginPath();
  rgb.moveTo(256, 295);
  rgb.lineTo(256, 512);
  rgb.stroke();
  rgb.setLineDash([]);

  // Streetlamps glow
  const lamps = [
    [138, 175],
    [374, 175],
  ];
  for (const [lx, ly] of lamps) {
    rgb.strokeStyle = "#3a4559";
    rgb.lineWidth = 4;
    rgb.beginPath();
    rgb.moveTo(lx, 315);
    rgb.lineTo(lx, ly);
    rgb.stroke();
    const g = rgb.createRadialGradient(lx, ly, 2, lx, ly, 58);
    g.addColorStop(0, "rgba(255, 224, 150, 0.92)");
    g.addColorStop(0.3, "rgba(255, 190, 95, 0.35)");
    g.addColorStop(1, "rgba(255, 170, 80, 0)");
    rgb.fillStyle = g;
    rgb.beginPath();
    rgb.arc(lx, ly, 58, 0, Math.PI * 2);
    rgb.fill();
  }

  // Parked car (right side)
  const drawCar = (ctx, x, y, w, h, color, isIR) => {
    ctx.fillStyle = isIR ? "#452010" : color;
    ctx.beginPath();
    ctx.roundRect(x, y + h * 0.35, w, h * 0.65, 8);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(x + w * 0.14, y, w * 0.72, h * 0.46, 10);
    ctx.fill();
    if (isIR) {
      // Hot hood / engine & tires
      const hood = ctx.createRadialGradient(x + w * 0.35, y + h * 0.68, 4, x + w * 0.35, y + h * 0.68, w * 0.45);
      hood.addColorStop(0, "#fff2b2");
      hood.addColorStop(0.45, "#ff7b24");
      hood.addColorStop(1, "rgba(180, 40, 10, 0)");
      ctx.fillStyle = hood;
      ctx.fillRect(x, y + h * 0.32, w, h * 0.68);
    } else {
      // Headlights
      ctx.fillStyle = "#ffe8a3";
      ctx.fillRect(x + 8, y + h * 0.58, 12, 8);
      ctx.fillRect(x + w - 20, y + h * 0.58, 12, 8);
    }
  };

  // Pedestrians & cyclist (high-contrast thermal targets!)
  const people = [
    { x: 188, y: 318, scale: 1.08, coat: "#2c3e55", cyclist: false },
    { x: 236, y: 306, scale: 0.92, coat: "#3b485c", cyclist: false },
    { x: 302, y: 325, scale: 1.15, coat: "#344658", cyclist: true },
    { x: 122, y: 334, scale: 1.0, coat: "#2d3b4d", cyclist: false },
  ];

  const drawPerson = (ctx, p, isIR) => {
    const s = p.scale;
    const x = p.x;
    const y = p.y;
    if (isIR) {
      // Soft thermal aura
      const aura = ctx.createRadialGradient(x, y + 26 * s, 4, x, y + 26 * s, 46 * s);
      aura.addColorStop(0, "rgba(255, 240, 175, 0.92)");
      aura.addColorStop(0.45, "rgba(255, 106, 26, 0.55)");
      aura.addColorStop(1, "rgba(255, 60, 10, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(x, y + 26 * s, 46 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    // Head
    ctx.fillStyle = isIR ? "#fff8d6" : "#d2b8a0";
    ctx.beginPath();
    ctx.arc(x, y, 8.5 * s, 0, Math.PI * 2);
    ctx.fill();
    // Torso
    ctx.fillStyle = isIR ? "#ffae42" : p.coat;
    ctx.beginPath();
    ctx.roundRect(x - 11 * s, y + 10 * s, 22 * s, 32 * s, 6 * s);
    ctx.fill();
    // Legs
    ctx.fillStyle = isIR ? "#ff6a1a" : "#1c2432";
    ctx.fillRect(x - 9 * s, y + 40 * s, 7 * s, 26 * s);
    ctx.fillRect(x + 2 * s, y + 40 * s, 7 * s, 26 * s);
    if (p.cyclist) {
      // Bicycle wheels
      ctx.strokeStyle = isIR ? "#cc4d14" : "#6c7c92";
      ctx.lineWidth = 3 * s;
      ctx.beginPath();
      ctx.arc(x - 16 * s, y + 58 * s, 12 * s, 0, Math.PI * 2);
      ctx.arc(x + 16 * s, y + 58 * s, 12 * s, 0, Math.PI * 2);
      ctx.stroke();
    }
  };

  // --- IR Background (cold dark indigo-charcoal thermal floor) ---
  const irBg = ir.createLinearGradient(0, 0, 0, size);
  irBg.addColorStop(0, "#090814");
  irBg.addColorStop(0.55, "#141026");
  irBg.addColorStop(1, "#1c1324");
  ir.fillStyle = irBg;
  ir.fillRect(0, 0, size, size);

  // Faint cold structures in IR
  ir.fillStyle = "#19142c";
  ir.fillRect(0, 120, 145, 180);
  ir.fillRect(365, 105, 147, 195);
  ir.strokeStyle = "rgba(120, 72, 150, 0.22)";
  ir.lineWidth = 2;
  ir.beginPath();
  ir.moveTo(155, 290);
  ir.lineTo(48, 512);
  ir.moveTo(357, 290);
  ir.lineTo(464, 512);
  ir.stroke();

  // Warm streetlamp bulbs in IR
  for (const [lx, ly] of lamps) {
    const g = ir.createRadialGradient(lx, ly, 1, lx, ly, 24);
    g.addColorStop(0, "#fff5c8");
    g.addColorStop(0.45, "#ff6a1a");
    g.addColorStop(1, "rgba(255, 80, 20, 0)");
    ir.fillStyle = g;
    ir.beginPath();
    ir.arc(lx, ly, 24, 0, Math.PI * 2);
    ir.fill();
  }

  // Draw vehicles & people on both RGB and IR at identical coordinates!
  drawCar(rgb, 368, 322, 92, 54, "#24344c", false);
  drawCar(ir, 368, 322, 92, 54, "#24344c", true);

  for (const p of people) {
    drawPerson(rgb, p, false);
    drawPerson(ir, p, true);
  }

  // Sample 24x24 patch grids directly from the exact canvases so Act 03-05 match pixel-for-pixel!
  const rgbData = rgb.getImageData(0, 0, size, size).data;
  const irData = ir.getImageData(0, 0, size, size).data;
  const gridN = 24;
  const rgbPatches = new Float32Array(gridN * gridN * 3);
  const irPatches = new Float32Array(gridN * gridN * 3);
  const heatMap = new Float32Array(gridN * gridN);

  for (let gy = 0; gy < gridN; gy++) {
    for (let gx = 0; gx < gridN; gx++) {
      const px = Math.floor(((gx + 0.5) / gridN) * size);
      const py = Math.floor(((gy + 0.5) / gridN) * size);
      const idx = (py * size + px) * 4;
      const out = (gy * gridN + gx) * 3;
      rgbPatches[out] = rgbData[idx] / 255;
      rgbPatches[out + 1] = rgbData[idx + 1] / 255;
      rgbPatches[out + 2] = rgbData[idx + 2] / 255;

      irPatches[out] = irData[idx] / 255;
      irPatches[out + 1] = irData[idx + 1] / 255;
      irPatches[out + 2] = irData[idx + 2] / 255;
      // Thermal heat intensity (red/yellow channel dominance)
      heatMap[gy * gridN + gx] = clamp01((irData[idx] * 0.7 + irData[idx + 1] * 0.3 - 30) / 210);
    }
  }

  const rgbTex = new CanvasTexture(rgbCanvas);
  const irTex = new CanvasTexture(irCanvas);
  rgbTex.wrapS = rgbTex.wrapT = ClampToEdgeWrapping;
  irTex.wrapS = irTex.wrapT = ClampToEdgeWrapping;

  return { rgbTex, irTex, rgbPatches, irPatches, heatMap, gridN };
}

export function createThermalViewportScene(textures) {
  const group = new Group();

  const uniforms = {
    uRgbTex: { value: textures.rgbTex },
    uIrTex: { value: textures.irTex },
    uDarkness: { value: 0 },
    uBlur: { value: 0 },
    uFog: { value: 0 },
    uScanX: { value: -0.2 },
    uScanActive: { value: 0 },
    uGridOverlay: { value: 0 },
    uOpacity: { value: 1 },
    uTime: { value: 0 },
    uRes: { value: new Vector2(512, 512) },
  };

  const mat = new ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    side: DoubleSide,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D uRgbTex;
      uniform sampler2D uIrTex;
      uniform float uDarkness, uBlur, uFog, uScanX, uScanActive, uGridOverlay, uOpacity, uTime;
      varying vec2 vUv;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      vec3 sampleBlurredRgb(vec2 uv, float radius) {
        if (radius < 0.0005) return texture2D(uRgbTex, uv).rgb;
        vec3 sum = vec3(0.0);
        float wSum = 0.0;
        for (int dx = -2; dx <= 2; dx++) {
          for (int dy = -2; dy <= 2; dy++) {
            vec2 off = vec2(float(dx), float(dy)) * radius;
            float w = exp(-dot(vec2(dx, dy), vec2(dx, dy)) * 0.28);
            sum += texture2D(uRgbTex, clamp(uv + off, 0.0, 1.0)).rgb * w;
            wSum += w;
          }
        }
        return sum / wSum;
      }

      void main() {
        // 1. Degraded RGB branch: Blur -> Darkness -> Fog (up to 0.97 scattering)
        vec3 rgbCol = sampleBlurredRgb(vUv, uBlur * 0.014);
        // Darkness gamma & exposure crush + high-ISO sensor noise
        float darkFactor = mix(1.0, 0.14, uDarkness);
        rgbCol *= darkFactor;
        rgbCol += (hash(vUv * 512.0 + floor(uTime * 18.0)) - 0.5) * 0.08 * uDarkness;
        // Volumetric fog scattering (DV-500 fog intensities up to 0.97)
        float fogNoise = 0.92 + 0.08 * sin(vUv.x * 7.0 + uTime * 0.35) * cos(vUv.y * 5.0 - uTime * 0.2);
        vec3 fogColor = vec3(0.68, 0.72, 0.77) * fogNoise;
        rgbCol = mix(rgbCol, fogColor, uFog * 0.91);

        // 2. Long-Wave Infrared (LWIR) branch: unaffected by visible-light corruptions
        vec3 irCol = texture2D(uIrTex, vUv).rgb;
        // Subtle thermal scanline texture
        irCol *= 0.94 + 0.06 * sin(vUv.y * 240.0 + uTime * 2.0);

        // 3. Spectral wipe controlled by uScanX
        float split = smoothstep(uScanX - 0.018, uScanX + 0.018, vUv.x);
        // Right of scanline = IR when active, left = degraded RGB
        float irMix = (1.0 - split) * uScanActive;
        vec3 col = mix(rgbCol, irCol, irMix);

        // Glowing amber spectral blade at uScanX
        float dx = (vUv.x - uScanX) * 65.0;
        float blade = exp(-(dx * dx)) * uScanActive;
        col += vec3(1.0, 0.52, 0.16) * blade * 1.65;

        // 24x24 CLIP ViT-L/14 patch grid preview overlay (transitioning into Act 03)
        if (uGridOverlay > 0.005) {
          vec2 g = abs(fract(vUv * 24.0 - 0.5) - 0.5) / 0.04;
          float line = 1.0 - min(min(g.x, g.y), 1.0);
          col = mix(col, vec3(0.22, 0.74, 0.97), line * 0.55 * uGridOverlay);
        }

        // Crisp border frame
        vec2 b = smoothstep(0.0, 0.008, vUv) * smoothstep(0.0, 0.008, 1.0 - vUv);
        float border = 1.0 - b.x * b.y;
        col += mix(vec3(0.22, 0.74, 0.97), vec3(1.0, 0.42, 0.10), uScanActive) * border * 0.55;

        gl_FragColor = vec4(col, uOpacity);
      }
    `,
  });

  const planeW = 5.4;
  const planeH = 5.4;
  const plane = new Mesh(new PlaneGeometry(planeW, planeH), mat);
  group.add(plane);

  // Subtle corner brackets around viewport
  const bracketPts = [];
  const hw = planeW / 2 + 0.14;
  const hh = planeH / 2 + 0.14;
  const bl = 0.42;
  for (const [sx, sy] of [
    [-1, 1],
    [1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    bracketPts.push(sx * hw, sy * hh, 0.02, sx * (hw - bl), sy * hh, 0.02);
    bracketPts.push(sx * hw, sy * hh, 0.02, sx * hw, sy * (hh - bl), 0.02);
  }
  const bracketGeo = new BufferGeometry();
  bracketGeo.setAttribute("position", new Float32BufferAttribute(bracketPts, 3));
  const bracketMat = new LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.65 });
  const brackets = new LineSegments(bracketGeo, bracketMat);
  group.add(brackets);

  function update(pageT, elapsed) {
    // Visible across Act 01 (0-11.5), Act 02 (11.5-22.0), and fading into Act 03 (22.0-24.2)
    const vis = timeEnvelope(pageT, 0.0, 0.8, 22.2, 24.0);
    group.visible = vis > 0.002;
    if (!group.visible) return;

    uniforms.uTime.value = elapsed;
    uniforms.uOpacity.value = easings.smooth(vis);

    // Act 01 progressive degradation: Darkness (2.0-5.5), Blur (4.5-8.0), Fog (7.2-11.0)
    const dark = easings.inOut2(timeProgress(pageT, 2.0, 5.2)) * (1 - 0.25 * timeProgress(pageT, 8.5, 11.0));
    const blur = easings.inOut2(timeProgress(pageT, 4.6, 8.0));
    const fog = easings.inOut2(timeProgress(pageT, 7.2, 10.8));

    uniforms.uDarkness.value = dark;
    uniforms.uBlur.value = blur;
    uniforms.uFog.value = fog;

    // Act 02 spectral scanline sweeps left -> right (12.2 -> 18.5), revealing LWIR
    const scanActive = timeProgress(pageT, 11.6, 12.6);
    const scanSweep = easings.inOut3(timeProgress(pageT, 12.2, 18.8));
    uniforms.uScanActive.value = scanActive;
    uniforms.uScanX.value = lerp(-0.08, 1.08, scanSweep);

    // Grid overlay lights up right before Act 03 splits into 24x24 3D patches
    uniforms.uGridOverlay.value = easings.out3(timeProgress(pageT, 19.6, 22.0));
    bracketMat.opacity = 0.65 * uniforms.uOpacity.value;
    bracketMat.color.setHex(scanActive > 0.4 ? 0xff6a1a : 0x38bdf8);
  }

  return { group, uniforms, update };
}
