import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Clock,
  Color,
  ColorManagement,
  DynamicDrawUsage,
  EffectComposer,
  HalfFloatType,
  PerspectiveCamera,
  Points,
  RenderPass,
  SRGBColorSpace,
  Scene,
  ShaderMaterial,
  ShaderPass,
  UnrealBloomPass,
  Vector2,
  Vector3,
  WebGLRenderTarget,
  WebGLRenderer,
} from "./lib/three.js";
import {
  COPY_BY_LOCALE,
  DUALVISION_TIMELINE,
  LOCAL_XATTN_CODE,
  MICRO_BEATS,
} from "./timeline.js";
import {
  clamp01,
  createCubicSpline,
  createStyleWriter,
  easings,
  lerp,
  sampleClampedHermiteTrack,
  timeEnvelope,
  timeProgress,
} from "./math.js";
import { FILM_GRAIN_SHADER, POINTER_FRAG, POINTER_VERT } from "./shaders/screenEffects.js";
import { generateAlignedStreetTextures } from "./shaders/thermalDegrade.js";
import { createDomIntroCompute } from "./scenes/DomIntroCompute.js";
import { createNightStreetScene } from "./scenes/Act01NightStreet.js";
import { createVoxelLatticeScene } from "./scenes/Act03VoxelLattice.js";
import { createMicroXAttnScene } from "./scenes/Act05MicroXAttn.js";
import { createDegGateScene } from "./scenes/Act07DegGate.js";
import { createAgenticFactoryScene } from "./scenes/Act08AgenticFactory.js";
import { createShowdownAndFinaleScene } from "./scenes/Act09Showdown.js";

function highlightPython(line) {
  const esc = line.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]);
  return esc
    .replace(/(#.*)$/, '<span class="cm">$1</span>')
    .replace(/\b(for|in|return)\b/g, '<span class="kw">$1</span>')
    .replace(/\b(local_2d|softmax|LN|FFN|LLM_LoRA|Proj)\b/g, '<span class="fn">$1</span>');
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

// Deterministic impact camera shake (identical on frame-by-frame export!)
function impactShake(t, hitT, duration = 0.65, amp = 0.14) {
  const u = t - hitT;
  if (u < 0 || u > duration) return [0, 0];
  const decay = (1 - u / duration) ** 2;
  return [Math.sin(u * 62.0) * amp * decay, Math.cos(u * 49.0) * amp * 0.7 * decay];
}

export function createDualVisionRenderer({
  canvas,
  getTargetProgress,
  soundEngine,
  onHudUpdate,
  domRefs,
}) {
  const writeStyle = createStyleWriter();
  let width = window.innerWidth;
  let height = window.innerHeight;
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
  let locale = "zh-CN";
  let debugTime = null;
  let pageTime = 0;
  let prevPageTime = 0;
  let jumpNext = true;
  let isAlive = true;

  ColorManagement.enabled = false;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
    powerPreference: "high-performance",
  });
  renderer.outputColorSpace = SRGBColorSpace;
  renderer.setPixelRatio(pixelRatio);
  renderer.setSize(width, height, false);
  renderer.setClearColor(0x0b101b, 1);

  const scene = new Scene();
  scene.background = new Color("#0b101b");
  const camera = new PerspectiveCamera(42, width / height, 0.1, 220);
  scene.add(camera);

  const rt = new WebGLRenderTarget(width * pixelRatio, height * pixelRatio, {
    type: HalfFloatType,
  });
  const composer = new EffectComposer(renderer, rt);
  composer.setPixelRatio(pixelRatio);
  composer.setSize(width, height);
  composer.addPass(new RenderPass(scene, camera));
  const bloomPass = new UnrealBloomPass(new Vector2(width, height), 0.36, 0.46, 0.56);
  composer.addPass(bloomPass);
  const filmPass = new ShaderPass(FILM_GRAIN_SHADER);
  composer.addPass(filmPass);
  const filmU = filmPass.uniforms;
  filmU.uRes.value.set(width * pixelRatio, height * pixelRatio);

  // Build aligned textures, Opening DOM Visual Compute Bridge & all 3D scenes
  const textures = generateAlignedStreetTextures();
  const domIntro = createDomIntroCompute(domRefs.domIntroHost, textures);
  const streetScene = createNightStreetScene();
  const voxelScene = createVoxelLatticeScene(textures);
  const microScene = createMicroXAttnScene();
  const gateScene = createDegGateScene();
  const factoryScene = createAgenticFactoryScene();
  const showdownScene = createShowdownAndFinaleScene();

  scene.add(
    domIntro.shatterPoints,
    streetScene.group,
    voxelScene.group,
    microScene.group,
    gateScene.group,
    factoryScene.group,
    showdownScene.group,
  );

  // Pointer spark trail
  const trailMax = 80;
  const trailPos = new Float32Array(trailMax * 3);
  const trailCol = new Float32Array(trailMax * 3);
  const trailSize = new Float32Array(trailMax);
  const trailAlpha = new Float32Array(trailMax);
  const trailLife = new Float32Array(trailMax);
  let trailCursor = 0;

  const trailGeo = new BufferGeometry();
  trailGeo.setAttribute("position", new BufferAttribute(trailPos, 3).setUsage(DynamicDrawUsage));
  trailGeo.setAttribute("aColor", new BufferAttribute(trailCol, 3).setUsage(DynamicDrawUsage));
  trailGeo.setAttribute("aSize", new BufferAttribute(trailSize, 1).setUsage(DynamicDrawUsage));
  trailGeo.setAttribute("aAlpha", new BufferAttribute(trailAlpha, 1).setUsage(DynamicDrawUsage));
  const trailU = { uPx: { value: 1 } };
  const trailPoints = new Points(
    trailGeo,
    new ShaderMaterial({
      uniforms: trailU,
      vertexShader: POINTER_VERT,
      fragmentShader: POINTER_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    }),
  );
  trailPoints.frustumCulled = false;
  camera.add(trailPoints);

  const onPointerMove = (e) => {
    if (e.pointerType === "touch") return;
    const nx = (e.clientX / Math.max(1, width)) * 2 - 1;
    const ny = -(e.clientY / Math.max(1, height)) * 2 + 1;
    const zDist = 6.5;
    const halfH = Math.tan((camera.fov * Math.PI) / 360) * zDist;
    const halfW = halfH * camera.aspect;
    const i = trailCursor;
    trailCursor = (trailCursor + 1) % trailMax;
    trailPos[i * 3] = nx * halfW;
    trailPos[i * 3 + 1] = ny * halfH;
    trailPos[i * 3 + 2] = -zDist;
    const isWarm = (pageTime > 26 && pageTime < 42) || (pageTime > 102 && pageTime < 116);
    trailCol[i * 3] = isWarm ? 1.0 : 0.22;
    trailCol[i * 3 + 1] = isWarm ? 0.45 : 0.85;
    trailCol[i * 3 + 2] = isWarm ? 0.14 : 0.92;
    trailSize[i] = 15;
    trailLife[i] = 1.0;
    trailAlpha[i] = 0.65;
  };
  window.addEventListener("pointermove", onPointerMove, { passive: true });

  // Cinema Camera Keyframes with Emphasis Holds, Whip-Pans, Dolly Zoom (fov) & Dutch Tilt (roll)
  const cameraKeyframes = [
    // Act 01: DOM intro -> push into 3D night street -> Emphasis Hold in 0.97 fog
    { t: 0.0, p: [0.0, 1.1, 6.8], l: [0, 0.1, -6.0], fov: 42, roll: 0 },
    { t: 12.0, p: [0.0, 1.0, 5.8], l: [0, 0.1, -6.0], fov: 42, roll: 0 },
    { t: 20.5, p: [0.1, 0.75, 2.8], l: [-0.2, -0.1, -6.5], fov: 42, roll: 0 },
    { t: 25.5, p: [0.1, 0.75, 2.8], l: [-0.2, -0.1, -6.5], fov: 42, roll: 0 }, // Emphasis Hold
    // Act 02: Thermal Z-scan sweep -> Green Bin close-up & Emphasis Hold
    { t: 31.5, c2: 1, p: [2.2, 1.4, 3.8], l: [-0.2, -0.2, -5.0], fov: 42, roll: 0 },
    { t: 35.5, c2: 1, p: [-0.6, 0.4, 1.6], l: [-3.35, -0.85, -2.4], fov: 40, roll: 0 },
    { t: 40.5, c2: 1, p: [-0.6, 0.4, 1.6], l: [-3.35, -0.85, -2.4], fov: 40, roll: 0 }, // Emphasis Hold
    // Act 03: Whip-Pan into 45° Dual 24x24 Voxel Crystal Cutaway
    { t: 44.5, c2: 1, p: [4.2, 3.8, 9.6], l: [0, 0, 0], fov: 42, roll: 0 },
    { t: 56.0, c2: 1, p: [-3.4, 3.2, 9.2], l: [0, 0, 0], fov: 42, roll: 0 },
    // Act 04: Addition -> Dolly Zoom (fov 42->56) + Dutch Tilt (-0.085 rad) on 4x O(4N^2) Wall + Hold
    { t: 62.5, c2: 1, p: [0.4, 1.6, 9.8], l: [0, 0, 0], fov: 42, roll: 0 },
    { t: 70.5, c2: 1, p: [0.0, 1.1, 14.2], l: [0, 0.1, -1.5], fov: 56, roll: -0.085 },
    { t: 76.2, c2: 1, p: [0.0, 1.1, 14.2], l: [0, 0.1, -1.5], fov: 56, roll: -0.085 }, // Emphasis Hold
    // Act 05: Macro Zoom inside Eq.(3) single token
    { t: 81.5, c2: 1, p: [2.5, 1.4, 6.0], l: [0.1, 0.1, 0], fov: 42, roll: 0 },
    { t: 90.0, c2: 1, p: [-2.4, 1.8, 5.8], l: [0.2, -0.1, 0], fov: 42, roll: 0 },
    { t: 93.0, c2: 1, p: [-2.4, 1.8, 5.8], l: [0.2, -0.1, 0], fov: 42, roll: 0 }, // Hold on Softmax Pillars
    { t: 99.5, c2: 1, p: [1.8, 1.5, 6.6], l: [0.4, 0.3, 0], fov: 42, roll: 0 },
    // Act 06: Multi-scale Cones r=1/2/3 & 2N->N Collapse + Hold
    { t: 106.0, c2: 1, p: [2.8, 2.5, 7.8], l: [-0.2, -0.3, 0], fov: 42, roll: 0 },
    { t: 114.0, c2: 1, p: [-2.4, 2.6, 7.6], l: [0, -0.2, 0], fov: 42, roll: 0 },
    { t: 119.5, c2: 1, p: [0.0, 1.1, 10.4], l: [0, 0, 0], fov: 42, roll: 0 },
    { t: 123.5, c2: 1, p: [0.0, 1.1, 10.4], l: [0, 0, 0], fov: 42, roll: 0 }, // Collapse Hold
    // Act 07: Deg-Aware Gate
    { t: 128.0, c2: 1, p: [0.0, 0.6, 9.6], l: [0, 0.0, 0], fov: 42, roll: 0 },
    { t: 141.0, c2: 1, p: [0.4, 0.8, 9.4], l: [0, 0.0, 0], fov: 42, roll: 0 },
    // Act 08: DV-204K Factory
    { t: 150.0, c2: 1, p: [-2.2, 2.5, 9.4], l: [0, 0, 0], fov: 42, roll: 0 },
    { t: 161.0, c2: 1, p: [2.0, 2.2, 9.6], l: [0, 0, 0], fov: 42, roll: 0 },
    // Act 09: Fig.7 Cards + DV-500 Curves
    { t: 167.0, p: [-1.4, 0.2, 9.6], l: [-1.0, 0.0, 0], fov: 42, roll: 0 },
    { t: 175.0, p: [0.4, 0.2, 10.4], l: [0.1, 0.0, 0], fov: 42, roll: 0 },
    // Act 10: DUALVISION Prism Finale
    { t: 186.5, p: [0.0, 0.0, 9.4], l: [0, 0, 0], fov: 42, roll: 0 },
    { t: 195.0, p: [0.0, 0.0, 8.6], l: [0, 0, 0], fov: 42, roll: 0 },
  ];

  const c2Frames = cameraKeyframes.filter((k) => k.c2);
  const c2Times = c2Frames.map((k) => k.t);
  const camSpline = {
    t0: c2Times[0],
    t1: c2Times[c2Times.length - 1],
    p: [0, 1, 2].map((ax) => createCubicSpline(c2Times, c2Frames.map((k) => k.p[ax]))),
    l: [0, 1, 2].map((ax) => createCubicSpline(c2Times, c2Frames.map((k) => k.l[ax]))),
  };
  const allTimes = cameraKeyframes.map((k) => k.t);
  const lookTarget = new Vector3();

  // Whip-pan transition timestamps for horizontal camera whip + chromatic aberration burst
  const whipTimes = [41.8, 77.6, 125.6, 143.6, 163.6];

  function updateCamera(t, elapsed) {
    const inSpline = t > camSpline.t0 && t < camSpline.t1;
    const pos = [0, 1, 2].map((ax) =>
      inSpline
        ? camSpline.p[ax](t)
        : sampleClampedHermiteTrack(allTimes, cameraKeyframes.map((k) => k.p[ax]), t),
    );
    const look = [0, 1, 2].map((ax) =>
      inSpline
        ? camSpline.l[ax](t)
        : sampleClampedHermiteTrack(allTimes, cameraKeyframes.map((k) => k.l[ax]), t),
    );
    const fov = sampleClampedHermiteTrack(allTimes, cameraKeyframes.map((k) => k.fov), t);
    const roll = sampleClampedHermiteTrack(allTimes, cameraKeyframes.map((k) => k.roll), t);

    // Deterministic Impact Shakes at 4N^2 overload (68.5s), 2N->N collapse (116.5s) & storm (131.5s)
    const [sx1, sy1] = impactShake(t, 68.5, 0.7, 0.14);
    const [sx2, sy2] = impactShake(t, 116.5, 0.8, 0.18);
    const [sx3, sy3] = impactShake(t, 131.5, 0.6, 0.1);
    pos[0] += sx1 + sx2 + sx3;
    pos[1] += sy1 + sy2 + sy3;

    // Whip-Pan horizontal swoosh impulse
    let whipBurst = 0;
    for (const wt of whipTimes) {
      const w = timeEnvelope(t, wt - 0.35, wt, wt, wt + 0.35);
      if (w > 0.001) {
        pos[0] += Math.sin((t - wt) * 9.0) * 1.4 * w;
        whipBurst = Math.max(whipBurst, w);
      }
    }

    const aspectPad = Math.max(1, 1.38 / Math.max(0.5, camera.aspect));
    pos[2] *= lerp(1, aspectPad, 0.6);

    const floatAmp = 0.032 * (1 - timeProgress(t, 185, 189));
    pos[0] += Math.sin(elapsed * 0.34) * floatAmp;
    pos[1] += Math.cos(elapsed * 0.25) * floatAmp;

    camera.position.set(pos[0], pos[1], pos[2]);
    lookTarget.set(look[0], look[1], look[2]);
    camera.up.set(Math.sin(roll), Math.cos(roll), 0);
    camera.lookAt(lookTarget);
    if (Math.abs(camera.fov - fov) > 0.01) {
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    return whipBurst;
  }

  // Unified 3D -> 2D Spatial Projection Annotations across ALL 10 Acts!
  const projVec = new Vector3();
  const projectToScreen = (v) => {
    projVec.copy(v).project(camera);
    return {
      x: (projVec.x * 0.5 + 0.5) * width,
      y: (-projVec.y * 0.5 + 0.5) * height,
      behind: projVec.z > 1,
    };
  };

  // Dynamic bilingual projected badges (Street + Voxel)
  const makeDynamicBadges = (anchors) =>
    anchors.map((a) => {
      const el = document.createElement("div");
      el.className = `dv-3d-badge ${a.tone || "cyan"}`;
      const kEl = document.createElement("span");
      kEl.className = "badge-k";
      const vEl = document.createElement("span");
      vEl.className = "badge-v";
      el.append(kEl, vEl);
      domRefs.labelsHost.appendChild(el);
      return { el, kEl, vEl, a };
    });

  const streetBadges = makeDynamicBadges(streetScene.projectedAnchors);
  const voxelBadges = makeDynamicBadges(voxelScene.projectedAnchors);

  // Static bilingual-friendly badges (Micro, Gate, Factory, Showdown)
  const makeBadgeSet = (list, extraClass = "") =>
    list.map((item) => {
      const el = document.createElement("div");
      el.className = `dv-3d-badge ${extraClass}`;
      el.innerHTML = `<span class="badge-k">${item.k}</span><span class="badge-v">${item.v}</span>`;
      domRefs.labelsHost.appendChild(el);
      return { el, pos: item.pos };
    });

  const microBadges = makeBadgeSet(microScene.anchors, "micro");
  const gateBadges = makeBadgeSet(gateScene.anchors, "gate");
  const factoryBadges = makeBadgeSet(factoryScene.stations, "factory");
  const showdownBadges = makeBadgeSet(showdownScene.anchors, "bench");

  const updateDynamicBadges = (set) => {
    const isEn = locale === "en";
    for (const item of set) {
      const op = item.a.alpha;
      if (op < 0.02) {
        writeStyle(item.el, "opacity", 0);
      } else {
        const kTxt = isEn ? item.a.kEn : item.a.kZh;
        const vTxt = isEn ? item.a.vEn : item.a.vZh;
        if (item.kEl.textContent !== kTxt) item.kEl.textContent = kTxt;
        if (item.vEl.textContent !== vTxt) item.vEl.textContent = vTxt;
        const p = projectToScreen(item.a.pos);
        writeStyle(item.el, "opacity", p.behind ? 0 : op);
        writeStyle(item.el, "transform", `translate3d(${p.x}px,${p.y}px,0) translate(-50%,-50%)`);
      }
    }
  };

  const updateStaticBadges = (set, op) => {
    for (const b of set) {
      if (op < 0.02) {
        writeStyle(b.el, "opacity", 0);
      } else {
        const p = projectToScreen(b.pos);
        writeStyle(b.el, "opacity", p.behind ? 0 : op);
        writeStyle(b.el, "transform", `translate3d(${p.x}px,${p.y}px,0) translate(-50%,-50%)`);
      }
    }
  };

  // Code typewriter (Act 06 Multi-Scale Cones)
  const codeEls = LOCAL_XATTN_CODE.map(() => {
    const li = document.createElement("li");
    domRefs.codeLines.appendChild(li);
    return li;
  });
  const codeCharCounts = LOCAL_XATTN_CODE.map(() => -1);

  function updateCodePanel(t) {
    const op = timeEnvelope(t, 102.0, 103.2, 123.5, 125.2);
    writeStyle(domRefs.codePanel, "opacity", op);
    writeStyle(domRefs.codePanel, "visibility", op > 0.01 ? "visible" : "hidden");
    if (op <= 0.01) return;
    let activeLine = -1;
    LOCAL_XATTN_CODE.forEach((line, idx) => {
      const start = 102.4 + idx * 1.45;
      const chars = Math.floor(timeProgress(t, start, start + 1.1) * line.length);
      if (chars > 0) activeLine = idx;
      if (chars !== codeCharCounts[idx]) {
        codeCharCounts[idx] = chars;
        codeEls[idx].innerHTML =
          chars >= line.length ? highlightPython(line) : line.slice(0, chars);
      }
      codeEls[idx].classList.toggle("active", idx === activeLine);
    });
  }

  function updateDomOverlays(t) {
    const copy = COPY_BY_LOCALE[locale];
    const isEn = locale === "en";

    let beatIdx = 0;
    for (let i = 0; i < MICRO_BEATS.length; i++) {
      if (t >= MICRO_BEATS[i].t) beatIdx = i;
    }
    const beat = MICRO_BEATS[beatIdx];

    // Top Minimal Quantitative Telemetry Strip (always centered, 1 crisp formula/metric)
    if (domRefs.telemetryBar.textContent !== beat.telemetry) {
      domRefs.telemetryBar.textContent = beat.telemetry;
    }

    // Optional Bottom CC Subtitle (hidden by default via .cc-hidden!)
    const lineText = isEn ? beat.en : beat.zh;
    if (domRefs.subtitleTag.textContent !== beat.tag || domRefs.subtitleLine.textContent !== lineText) {
      domRefs.subtitleTag.textContent = beat.tag;
      domRefs.subtitleLine.textContent = lineText;
    }

    // Finale Overlay (Act 10: 186 -> 195s)
    const finOp = easings.out3(timeProgress(t, 186.0, 189.0));
    writeStyle(domRefs.finaleCard, "opacity", finOp);
    writeStyle(domRefs.finaleCard, "visibility", finOp > 0.01 ? "visible" : "hidden");
    domRefs.finaleCard.style.pointerEvents = finOp > 0.5 ? "auto" : "none";
    domRefs.finaleSub.textContent = copy.finaleSub;
    domRefs.finaleMeta.textContent = copy.finaleMeta;

    // Compact bottom-left timecode HUD
    const tc = `${beat.tag}  ·  ${fmtTime(t)} / 03:15`;
    if (domRefs.hudStatus.textContent !== tc) domRefs.hudStatus.textContent = tc;

    onHudUpdate?.(beat.ch, t);
  }

  const clock = new Clock();
  let rafId = 0;

  function render() {
    if (!isAlive) return;
    rafId = requestAnimationFrame(render);
    const dt = Math.min(clock.getDelta(), 0.05);
    const elapsed = clock.elapsedTime;

    const targetT =
      debugTime !== null ? debugTime : getTargetProgress() * DUALVISION_TIMELINE.end;
    const step = (targetT - pageTime) * (1 - Math.exp(-dt * 5.2));
    const maxStep = 24.0 * dt;
    prevPageTime = pageTime;
    pageTime = jumpNext
      ? targetT
      : pageTime + Math.max(-maxStep * 2, Math.min(maxStep, step));
    if (Math.abs(targetT - pageTime) < 1e-4) pageTime = targetT;
    const velocity = dt > 0.001 ? (pageTime - prevPageTime) / dt : 0;
    jumpNext = false;

    const whipBurst = updateCamera(pageTime, elapsed);

    domIntro.update(pageTime, pixelRatio, height);
    streetScene.update(pageTime, elapsed, pixelRatio, height);
    voxelScene.update(pageTime, elapsed);
    const microOp = microScene.update(pageTime - 3.0, elapsed, pixelRatio, height);
    const gateOp = gateScene.update(pageTime - 4.0, elapsed, pixelRatio, height);
    const factoryOp = factoryScene.update(pageTime - 4.0, elapsed, pixelRatio, height);
    const { showOp } = showdownScene.update(pageTime - 4.0, elapsed, pixelRatio, height);

    updateDynamicBadges(streetBadges);
    updateDynamicBadges(voxelBadges);
    updateStaticBadges(microBadges, microOp);
    updateStaticBadges(gateBadges, gateOp);
    updateStaticBadges(factoryBadges, factoryOp);
    updateStaticBadges(showdownBadges, showOp);

    // Update pointer spark trail
    let trailDirty = false;
    for (let i = 0; i < trailMax; i++) {
      if (trailLife[i] > 0) {
        trailLife[i] = Math.max(0, trailLife[i] - dt * 1.9);
        trailAlpha[i] = trailLife[i] * 0.65;
        trailSize[i] = 6 + trailLife[i] * 14;
        trailDirty = true;
      }
    }
    if (trailDirty) {
      trailGeo.attributes.position.needsUpdate = true;
      trailGeo.attributes.aColor.needsUpdate = true;
      trailGeo.attributes.aSize.needsUpdate = true;
      trailGeo.attributes.aAlpha.needsUpdate = true;
    }
    trailU.uPx.value = (height / 860) * pixelRatio;

    // Dynamic Postprocessing Modulation (Whip-Pan CA + Collapse Bloom Flash)
    const collapseFlash = timeEnvelope(pageTime, 116.5, 117.4, 117.5, 119.4);
    const scanGlow = timeEnvelope(pageTime, 26.2, 28.0, 31.5, 33.5);
    const quadAlarm = timeEnvelope(pageTime, 68.5, 70.0, 75.5, 77.2);

    bloomPass.strength = 0.36 + 0.52 * collapseFlash + 0.24 * scanGlow + 0.32 * whipBurst;
    filmU.uTime.value = elapsed;
    filmU.uCA.value = 0.0007 + 0.0034 * quadAlarm + 0.0055 * whipBurst;
    filmU.uGrain.value = pageTime > 14.0 && pageTime < 26.0 ? 0.056 : 0.032;
    filmU.uFlash.value = 0.24 * collapseFlash;

    updateCodePanel(pageTime);
    updateDomOverlays(pageTime);
    soundEngine?.update(pageTime, velocity);

    try {
      composer.render(dt);
    } catch (err) {
      console.error("Composer fallback:", err);
      renderer.render(scene, camera);
    }
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    filmU.uRes.value.set(width * pixelRatio, height * pixelRatio);
  }

  window.addEventListener("resize", resize);
  rafId = requestAnimationFrame(render);

  return {
    setLocale(next) {
      locale = next === "en" ? "en" : "zh-CN";
      domIntro.setLocale(locale);
      updateDomOverlays(pageTime);
    },
    setDebugT(t) {
      debugTime =
        t === null ? null : clamp01(t / DUALVISION_TIMELINE.end) * DUALVISION_TIMELINE.end;
      jumpNext = true;
    },
    jump() {
      jumpNext = true;
    },
    get pageTime() {
      return pageTime;
    },
    destroy() {
      isAlive = false;
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      renderer.dispose();
      rt.dispose();
    },
  };
}
