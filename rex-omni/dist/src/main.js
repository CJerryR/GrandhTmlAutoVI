/**
 * Rex-Omni v4.0 Main Orchestrator:
 * - Act I MotionHarness Live DOM Computation Overlay (Prompt -> Token IDs -> 16-dim Heatmap -> 3D Unproject)
 * - 3D->2D Bilingual `projectedAnchors` + Minimal Top Quantitative Telemetry Pill
 * - Subtitles DEFAULT OFF (`cc-hidden`), toggled via topbar button
 * - Cinema Camera FX: Emphasis Hold, Whip-Pan (CA + Bloom kick), Dolly Zoom, Dutch Tilt, Impact Shake
 * - 3-Layer MotionHarness Web Audio Conductor + Interactive 3-Question Quiz Modal (`aria-live`)
 * - Deterministic hooks: `window.__APP_DEBUG__` & `window.__REX_OMNI_DEBUG__`
 */
import { Vector3 } from '../vendor/three-and-postprocessing.js';
import { createRexRenderer } from './createRenderer.js';
import {
  CAMERA_KEYFRAMES,
  CHAPTERS,
  DURATION,
  IMPACT_EVENTS,
  QUIZ_DATA,
  SHOTS,
  WHIP_PAN_TIMES,
  formatTimecode,
  getShotIndex,
} from './timeline.js';
import {
  clamp,
  evalCameraTrack,
  evalImpactShake,
  evalWhipPan,
  timeEnvelope,
  timeProgress,
} from './math.js';
import { RexSoundEngine } from './audio/soundEngine.js';
import { createStage01Gap } from './scenes/Stage01Gap.js';
import { createStage02Tokens } from './scenes/Stage02Tokens.js';
import { createStage03NextPoint } from './scenes/Stage03NextPoint.js';
import { createStage04Factory } from './scenes/Stage04Factory.js';
import { createStage05Collapse } from './scenes/Stage05Collapse.js';
import { createStage06GrpoPurge } from './scenes/Stage06GrpoPurge.js';
import { createStage07Ablation } from './scenes/Stage07Ablation.js';
import { createStage08Finale } from './scenes/Stage08Finale.js';

const canvas = document.getElementById('gl');
const rex = createRexRenderer(canvas);
const sound = new RexSoundEngine();

const s1 = createStage01Gap();
const s2 = createStage02Tokens();
const s3 = createStage03NextPoint();
const s4 = createStage04Factory();
const s5 = createStage05Collapse();
const s6 = createStage06GrpoPurge();
const s7 = createStage07Ablation();
const s8 = createStage08Finale();

[s1, s2, s3, s4, s5, s6, s7, s8].forEach((st) => rex.scene.add(st.group));

// DOM references
const elProgressFill = document.getElementById('progressFill');
const elProgressTrack = document.getElementById('progressTrack');
const elTimecode = document.getElementById('timecode');
const elTopShotBadge = document.getElementById('topShotBadge');
const elTopTelemetry = document.getElementById('topTelemetry');
const elTopTelemetryText = document.getElementById('topTelemetryText');
const elIntroOverlay = document.getElementById('introOverlay');
const elIntroTyped = document.getElementById('introTyped');
const elIntroTokens = document.getElementById('introTokens');
const elIntroHeat = document.getElementById('introHeat');
const elSubtitleBar = document.getElementById('subtitleBar');
const elShotCaption = document.getElementById('shotCaption');
const elShotProgressFill = document.getElementById('shotProgressFill');
const elRail = document.getElementById('rail');
const elLabels = document.getElementById('labels');
const elFinale = document.getElementById('finaleOverlay');
const elFinaleSub = document.getElementById('finaleSub');
const elQuizModal = document.getElementById('quizModal');
const elQuizHeading = document.getElementById('quizHeading');
const elQuizBody = document.getElementById('quizBody');
const btnAutoplay = document.getElementById('btnAutoplay');
const btnAudio = document.getElementById('btnAudio');
const btnCC = document.getElementById('btnCC');
const btnQuiz = document.getElementById('btnQuiz');
const btnFinaleQuiz = document.getElementById('btnFinaleQuiz');
const btnQuizClose = document.getElementById('btnQuizClose');
const btnLocale = document.getElementById('btnLocale');
const btnReplay = document.getElementById('btnReplay');

// Build Act I DOM Token Chips & 16-Dim Embedding Heatmap
const INTRO_PROMPT_STR = 'Detect red apple in this image → <120><420><512><612>';
const INTRO_TOKENS = [
  { text: 'Detect', cls: '' },
  { text: 'red', cls: 'hot' },
  { text: 'apple', cls: 'hot' },
  { text: '<|box_start|>', cls: 'cyan' },
  { text: '<120>', cls: 'hot' },
  { text: '<420>', cls: 'hot' },
  { text: '<512>', cls: 'hot' },
  { text: '<612>', cls: 'hot' },
  { text: '<|box_end|>', cls: 'cyan' },
];
const introChipEls = INTRO_TOKENS.map((tok) => {
  const s = document.createElement('span');
  s.className = tok.cls ? `tchip ${tok.cls}` : 'tchip';
  s.textContent = tok.text;
  elIntroTokens.appendChild(s);
  return s;
});
for (let i = 0; i < 16; i++) {
  const cell = document.createElement('span');
  const val = 0.25 + 0.75 * Math.abs(Math.sin(i * 1.3 + 0.4));
  cell.style.background = i % 3 === 0 ? `rgba(0,229,255,${val.toFixed(2)})` : `rgba(255,106,26,${val.toFixed(2)})`;
  elIntroHeat.appendChild(cell);
}

// State
let locale = 'zh-CN';
let ccEnabled = false; // DEFAULT OFF per MotionHarness visual-first standard!
let targetT = 0;
let pageT = 0;
let autoplay = false;
let debugT = null;
let lastShotIdx = -1;
let lastLocaleRendered = '';
const labelPool = [];
const projVec = new Vector3();

function updateCCButton() {
  elSubtitleBar.classList.toggle('cc-hidden', !ccEnabled);
  btnCC.classList.toggle('active', ccEnabled);
  btnCC.textContent = locale === 'zh-CN' ? (ccEnabled ? '字幕: 开' : '字幕: 关') : (ccEnabled ? 'CC: ON' : 'CC: OFF');
}
updateCCButton();

function buildRail() {
  elRail.innerHTML = '';
  CHAPTERS.forEach((ch) => {
    const btn = document.createElement('button');
    btn.innerHTML = `<span>${ch.num} ${ch.name[locale]}</span><i></i>`;
    btn.addEventListener('click', () => {
      autoplay = false;
      btnAutoplay.classList.remove('active');
      btnAutoplay.textContent = 'PLAY 3:00';
      targetT = ch.t + 0.2;
    });
    elRail.appendChild(btn);
  });
}
buildRail();

function renderQuiz() {
  elQuizHeading.textContent = locale === 'zh-CN' ? 'Rex-Omni 核心机制自测（3 题）' : 'Rex-Omni Mechanism Self-Quiz (3 Questions)';
  elQuizBody.innerHTML = '';
  QUIZ_DATA.forEach((q) => {
    const wrap = document.createElement('div');
    wrap.className = 'quiz-q';
    const title = document.createElement('div');
    title.className = 'quiz-q-title';
    title.textContent = q.question[locale];
    wrap.appendChild(title);

    const opts = document.createElement('div');
    opts.className = 'quiz-opts';

    const fb = document.createElement('div');
    fb.className = 'quiz-feedback';
    fb.setAttribute('aria-live', 'polite');

    q.options.forEach((opt, idx) => {
      const b = document.createElement('button');
      b.className = 'quiz-opt';
      b.textContent = opt[locale];
      b.addEventListener('click', () => {
        [...opts.children].forEach((el, j) => {
          el.classList.remove('correct', 'wrong');
          if (j === q.correct) el.classList.add('correct');
          else if (j === idx) el.classList.add('wrong');
        });
        fb.textContent = q.explain[locale];
        fb.classList.add('show');
      });
      opts.appendChild(b);
    });

    wrap.appendChild(opts);
    wrap.appendChild(fb);
    elQuizBody.appendChild(wrap);
  });
}
renderQuiz();

function updateIntroDom(t) {
  const env = timeEnvelope(t, 0.0, 0.3, 4.3, 5.2);
  elIntroOverlay.style.opacity = String(env);
  elIntroOverlay.style.transform = `translate(-50%, -50%) scale(${(1 + (1 - env) * 0.08).toFixed(3)})`;
  if (env <= 0.01) return;

  const typeP = timeProgress(t, 0.2, 2.4);
  const chars = Math.floor(typeP * INTRO_PROMPT_STR.length);
  elIntroTyped.textContent = INTRO_PROMPT_STR.slice(0, chars);

  const tokP = timeProgress(t, 1.8, 3.4);
  introChipEls.forEach((el, idx) => {
    el.classList.toggle('on', tokP >= idx / introChipEls.length);
  });
  elIntroHeat.classList.toggle('on', t >= 3.0);
}

function updateShotDom(shotIdx, t) {
  const shot = SHOTS[shotIdx];
  const shotP = timeProgress(t, shot.t0, shot.t1);
  elShotProgressFill.style.width = `${shotP * 100}%`;
  elShotProgressFill.style.background = shot.accent;

  if (shotIdx === lastShotIdx && locale === lastLocaleRendered) return;
  lastShotIdx = shotIdx;
  lastLocaleRendered = locale;

  elTopShotBadge.textContent = `${shot.id} / ${SHOTS.length}`;
  elTopShotBadge.style.color = shot.accent;
  elTopTelemetry.style.borderColor = shot.accent;
  elTopTelemetryText.textContent = shot.telemetry[locale];
  elShotCaption.textContent = shot.caption[locale];

  [...elRail.children].forEach((b, i) => b.classList.toggle('on', i === shot.ch));
  elFinaleSub.textContent =
    locale === 'zh-CN'
      ? '以「预测下一个点」统一通用视觉感知 · 3B MLLM · IDEA'
      : 'DETECT ANYTHING VIA NEXT POINT PREDICTION · 3B MLLM · IDEA';
  btnFinaleQuiz.textContent = locale === 'zh-CN' ? '开始 3 题原理自测' : 'TAKE 3-QUESTION QUIZ';
  updateCCButton();
}

function renderProjectedAnchors(anchors) {
  const { width, height } = rex.getSize();
  while (labelPool.length < anchors.length) {
    const div = document.createElement('div');
    div.className = 'lbl';
    elLabels.appendChild(div);
    labelPool.push(div);
  }
  for (let i = 0; i < labelPool.length; i++) {
    const div = labelPool[i];
    if (i >= anchors.length || anchors[i].alpha <= 0.02) {
      div.style.opacity = '0';
      continue;
    }
    const spec = anchors[i];
    projVec.set(spec.pos[0], spec.pos[1], spec.pos[2]).project(rex.camera);
    if (projVec.z > 1) {
      div.style.opacity = '0';
      continue;
    }
    const x = (projVec.x * 0.5 + 0.5) * width;
    const y = (-projVec.y * 0.5 + 0.5) * height;
    const labelStr = typeof spec.text === 'string' ? spec.text : spec.text[locale];
    div.className = spec.cls ? `lbl ${spec.cls}` : 'lbl';
    if (div.textContent !== labelStr) div.textContent = labelStr;
    div.style.opacity = String(clamp(spec.alpha, 0, 1));
    div.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
  }
}

// Event listeners
window.addEventListener(
  'wheel',
  (e) => {
    if (elQuizModal.classList.contains('open')) return;
    e.preventDefault();
    autoplay = false;
    btnAutoplay.classList.remove('active');
    btnAutoplay.textContent = 'PLAY 3:00';
    targetT = clamp(targetT + e.deltaY * 0.01, 0, DURATION);
  },
  { passive: false },
);

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && elQuizModal.classList.contains('open')) {
    elQuizModal.classList.remove('open');
    return;
  }
  if (elQuizModal.classList.contains('open')) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowRight') {
    autoplay = false;
    btnAutoplay.classList.remove('active');
    btnAutoplay.textContent = 'PLAY 3:00';
    const nextIdx = Math.min(SHOTS.length - 1, getShotIndex(targetT) + 1);
    targetT = SHOTS[nextIdx].t0 + 0.15;
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') {
    autoplay = false;
    btnAutoplay.classList.remove('active');
    btnAutoplay.textContent = 'PLAY 3:00';
    const prevIdx = Math.max(0, getShotIndex(targetT) - 1);
    targetT = SHOTS[prevIdx].t0 + 0.15;
  } else if (e.key === ' ') {
    e.preventDefault();
    btnAutoplay.click();
  }
});

elProgressTrack.addEventListener('click', (e) => {
  const rect = elProgressTrack.getBoundingClientRect();
  targetT = clamp((e.clientX - rect.left) / rect.width, 0, 1) * DURATION;
});

btnAutoplay.addEventListener('click', () => {
  autoplay = !autoplay;
  btnAutoplay.classList.toggle('active', autoplay);
  btnAutoplay.textContent = autoplay ? 'PAUSE' : 'PLAY 3:00';
  if (autoplay && targetT >= DURATION - 0.5) targetT = 0;
});

btnAudio.addEventListener('click', () => {
  const on = sound.toggle();
  btnAudio.classList.toggle('active', on);
  btnAudio.textContent = on ? 'MUSIC: ON' : 'MUSIC: OFF';
});

btnCC.addEventListener('click', () => {
  ccEnabled = !ccEnabled;
  updateCCButton();
});

const openQuiz = () => {
  autoplay = false;
  btnAutoplay.classList.remove('active');
  btnAutoplay.textContent = 'PLAY 3:00';
  renderQuiz();
  elQuizModal.classList.add('open');
};
btnQuiz.addEventListener('click', openQuiz);
btnFinaleQuiz.addEventListener('click', openQuiz);
btnQuizClose.addEventListener('click', () => elQuizModal.classList.remove('open'));
elQuizModal.addEventListener('click', (e) => {
  if (e.target === elQuizModal) elQuizModal.classList.remove('open');
});

btnLocale.addEventListener('click', () => {
  locale = locale === 'zh-CN' ? 'en' : 'zh-CN';
  buildRail();
  renderQuiz();
  updateShotDom(getShotIndex(pageT), pageT);
});

btnReplay.addEventListener('click', () => {
  targetT = 0;
  pageT = 0;
  autoplay = true;
  btnAutoplay.classList.add('active');
  btnAutoplay.textContent = 'PAUSE';
});

window.addEventListener('resize', () => rex.resize());

let lastNow = performance.now();
const lookTarget = new Vector3();

function stepFrame(nowMs, forcedDt = null) {
  const dt = forcedDt !== null ? forcedDt : Math.min(0.05, Math.max(0.001, (nowMs - lastNow) / 1000));
  lastNow = nowMs;

  if (debugT !== null) {
    pageT = clamp(debugT, 0, DURATION);
    targetT = pageT;
  } else {
    if (autoplay) {
      targetT = clamp(targetT + dt * 1.0, 0, DURATION);
      if (targetT >= DURATION) {
        autoplay = false;
        btnAutoplay.classList.remove('active');
        btnAutoplay.textContent = 'PLAY 3:00';
      }
    }
    const alpha = 1 - Math.exp(-dt * 5.8);
    pageT += (targetT - pageT) * alpha;
    if (Math.abs(targetT - pageT) < 0.0005) pageT = targetT;
  }

  const elapsed = debugT !== null ? pageT : nowMs * 0.001;
  const { pixelRatio } = rex.getSize();

  // Cinema Camera: Cubic Hermite + Dolly Zoom FOV + Dutch Tilt Roll + Impact Shake
  const cam = evalCameraTrack(CAMERA_KEYFRAMES, pageT);
  const shake = evalImpactShake(pageT, IMPACT_EVENTS);
  const whip = evalWhipPan(pageT, WHIP_PAN_TIMES);
  const sway = 0.03 * (1 - timeProgress(pageT, 175, 178));

  rex.camera.position.set(
    cam.pos[0] + Math.sin(elapsed * 0.36) * sway + shake.sx,
    cam.pos[1] + Math.cos(elapsed * 0.28) * sway + shake.sy,
    cam.pos[2],
  );
  rex.camera.up.set(Math.sin(cam.roll), Math.cos(cam.roll), 0);
  lookTarget.set(cam.target[0] + shake.sx * 0.4, cam.target[1] + shake.sy * 0.4, cam.target[2]);
  rex.camera.lookAt(lookTarget);
  if (Math.abs(rex.camera.fov - cam.fov) > 0.01) {
    rex.camera.fov = cam.fov;
    rex.camera.updateProjectionMatrix();
  }

  updateIntroDom(pageT);

  const r1 = s1.update(pageT, elapsed);
  const r2 = s2.update(pageT, elapsed);
  const r3 = s3.update(pageT, elapsed);
  const r4 = s4.update(pageT, elapsed);
  const r5 = s5.update(pageT, elapsed);
  const r6 = s6.update(pageT, elapsed, pixelRatio);
  const r7 = s7.update(pageT, elapsed);
  const r8 = s8.update(pageT, elapsed, pixelRatio);

  elFinale.style.opacity = String(clamp(r8.finaleOpacity || 0, 0, 1));
  elFinale.style.pointerEvents = (r8.finaleOpacity || 0) > 0.5 ? 'auto' : 'none';

  renderProjectedAnchors([
    ...r1.projectedAnchors,
    ...r2.projectedAnchors,
    ...r3.projectedAnchors,
    ...r4.projectedAnchors,
    ...r5.projectedAnchors,
    ...r6.projectedAnchors,
    ...r7.projectedAnchors,
    ...r8.projectedAnchors,
  ]);

  // Post-Processing: SFT Glitch + GRPO Purge Flash + Whip-Pan CA & Bloom Burst!
  const glitch = r5.glitchIntensity || 0;
  const flash = r6.flash || 0;
  const bloomBoost = (r6.bloomBoost || 0) + whip * 0.28;
  rex.setPostParams({
    bloomStrength: 0.42 + glitch * 0.28 + bloomBoost,
    bloomThreshold: 0.7 - bloomBoost * 0.2,
    ca: 0.0007 + glitch * 0.0046 + whip * 0.0032,
    glitch,
    flash,
    grain: 0.04 + glitch * 0.025,
    vig: 0.34,
    time: elapsed,
  });

  updateShotDom(getShotIndex(pageT), pageT);
  elProgressFill.style.width = `${(pageT / DURATION) * 100}%`;
  elTimecode.textContent = `${formatTimecode(pageT)} / ${formatTimecode(DURATION)}`;
  sound.update(pageT);
  rex.render(dt);
}

function animate(now) {
  requestAnimationFrame(animate);
  if (debugT === null) stepFrame(now);
}
requestAnimationFrame(animate);

// Expose both __APP_DEBUG__ and __REX_OMNI_DEBUG__ deterministic frame-capture hooks
const debugApi = {
  duration: DURATION,
  shots: SHOTS.length,
  getT: () => pageT,
  setT: (t) => {
    debugT = clamp(Number(t) || 0, 0, DURATION);
    stepFrame(debugT * 1000, 1 / 60);
  },
  release: () => { debugT = null; },
  setLocale: (loc) => {
    locale = loc === 'en' ? 'en' : 'zh-CN';
    buildRail();
    renderQuiz();
    updateShotDom(getShotIndex(pageT), pageT);
  },
  setCC: (on) => {
    ccEnabled = Boolean(on);
    updateCCButton();
  },
};
window.__APP_DEBUG__ = debugApi;
window.__REX_OMNI_DEBUG__ = debugApi;
