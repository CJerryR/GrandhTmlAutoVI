import { clamp, timeEnvelope } from './math.js';
import {
  TOTAL_DURATION,
  GETOK_CHAPTERS,
  QUIZ_ITEMS,
  LOCALE_UI,
  getActIndex,
  getBeat,
} from './timeline.js';
import { createGETokRenderer } from './createRenderer.js';
import { createDiegeticStage } from './dom/DiegeticStage.js';
import { SoundEngine } from './audio/soundEngine.js';

const canvas = document.getElementById('webgl-canvas');
const diegeticEl = document.getElementById('diegetic-stage');
const projectedLayer = document.getElementById('projected-layer');
const paperBadge = document.getElementById('paper-badge');
const timeReadout = document.getElementById('time-readout');
const btnAutoplay = document.getElementById('btn-autoplay');
const btnSound = document.getElementById('btn-sound');
const btnCC = document.getElementById('btn-cc');
const btnQuiz = document.getElementById('btn-quiz');
const btnLang = document.getElementById('btn-lang');
const quizModal = document.getElementById('quiz-modal');
const quizTitle = document.getElementById('quiz-title');
const quizBody = document.getElementById('quiz-body');
const btnQuizClose = document.getElementById('btn-quiz-close');
const runeDock = document.getElementById('rune-dock');
const omniStrip = document.getElementById('omni-strip');
const subtitleBar = document.getElementById('subtitle-bar');
const subtitleText = document.getElementById('subtitle-text');
const subtitleFormula = document.getElementById('subtitle-formula');
const chapterRail = document.getElementById('chapter-rail');
const hudStage = document.getElementById('hud-stage');
const hudM1k = document.getElementById('hud-m1k');
const hudM1v = document.getElementById('hud-m1v');
const hudM2k = document.getElementById('hud-m2k');
const hudM2v = document.getElementById('hud-m2v');
const hudM3k = document.getElementById('hud-m3k');
const hudM3v = document.getElementById('hud-m3v');
const scrollHint = document.getElementById('scroll-hint');
const scrubberTrack = document.getElementById('scrubber-track');
const scrubberFill = document.getElementById('scrubber-fill');

let locale = 'zh-CN';
let targetT = 0.0;
let pageTime = 0.0;
let autoplay = false;
let soundEnabled = false;
let ccEnabled = false; // OFF by default: pure MotionHarness visual computation!
let debugMode = false;
let lastActIdx = -1;
let lastBeatIdx = -1;
const mouseNdc = { x: 0, y: 0 };

const soundEngine = new SoundEngine();
const diegeticStage = createDiegeticStage(diegeticEl);

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function renderQuiz() {
  const ui = LOCALE_UI[locale];
  quizTitle.textContent = ui.quizTitle;
  btnQuizClose.textContent = ui.quizClose;
  quizBody.innerHTML = '';

  QUIZ_ITEMS.forEach((item) => {
    const box = document.createElement('div');
    box.className = 'quiz-q';
    const qEl = document.createElement('div');
    qEl.className = 'quiz-q-title';
    qEl.textContent = locale === 'zh-CN' ? item.qZh : item.qEn;
    box.appendChild(qEl);

    const optsWrap = document.createElement('div');
    optsWrap.className = 'quiz-opts';
    const fb = document.createElement('div');
    fb.className = 'quiz-feedback';
    fb.setAttribute('aria-live', 'polite');

    const opts = locale === 'zh-CN' ? item.optionsZh : item.optionsEn;
    opts.forEach((optText, optIdx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-opt';
      btn.textContent = optText;
      btn.addEventListener('click', () => {
        optsWrap.querySelectorAll('.quiz-opt').forEach((b, i) => {
          b.classList.remove('correct', 'wrong');
          if (i === item.answer) b.classList.add('correct');
          else if (i === optIdx) b.classList.add('wrong');
        });
        fb.textContent = locale === 'zh-CN' ? item.explainZh : item.explainEn;
      });
      optsWrap.appendChild(btn);
    });

    box.appendChild(optsWrap);
    box.appendChild(fb);
    quizBody.appendChild(box);
  });
}

btnQuiz.addEventListener('click', () => {
  autoplay = false;
  btnAutoplay.classList.remove('active');
  btnAutoplay.textContent = LOCALE_UI[locale].autoplay;
  renderQuiz();
  quizModal.hidden = false;
});

btnQuizClose.addEventListener('click', () => {
  quizModal.hidden = true;
});

btnCC.addEventListener('click', () => {
  ccEnabled = !ccEnabled;
  subtitleBar.classList.toggle('cc-hidden', !ccEnabled);
  btnCC.classList.toggle('active', ccEnabled);
  btnCC.textContent = locale === 'zh-CN' ? (ccEnabled ? '字幕开' : '字幕关') : (ccEnabled ? 'CC ON' : 'CC OFF');
});

const RUNES = [
  '<OFF_-1,-1>', '<OFF_0,-1>', '<OFF_+1,-1>',
  '<OFF_-1,0>', '<OFF_0,0>', '<OFF_+1,0>',
  '<OFF_-1,+1>', '<OFF_0,+1>', '<OFF_+1,+1>',
  '<DELETE>',
];
const runeEls = RUNES.map((label) => {
  const el = document.createElement('span');
  el.className = 'rune-pill';
  el.textContent = label;
  runeDock.appendChild(el);
  return el;
});

const chapterBtns = GETOK_CHAPTERS.map((ch, idx) => {
  const btn = document.createElement('button');
  btn.className = 'chap-item';
  btn.type = 'button';
  btn.innerHTML = `<span class="chap-label">${ch.num} ${ch.zhName}</span><span class="chap-bar"></span>`;
  btn.addEventListener('click', () => {
    targetT = ch.t + 0.05;
    if (debugMode) pageTime = targetT;
    soundEngine.syncToTime(targetT, true);
  });
  chapterRail.appendChild(btn);
  return { btn, ch, idx };
});

const projCache = new Map();
function updateProjectedLabels(anchors) {
  const activeIds = new Set();
  for (const a of anchors) {
    if (!a.visible || a.opacity <= 0.02) continue;
    activeIds.add(a.id);
    let el = projCache.get(a.id);
    if (!el) {
      el = document.createElement('div');
      el.className = 'proj-tag';
      projectedLayer.appendChild(el);
      projCache.set(a.id, el);
    }
    el.textContent = locale === 'zh-CN' ? a.textZh : a.textEn;
    el.style.left = `${a.x.toFixed(1)}px`;
    el.style.top = `${a.y.toFixed(1)}px`;
    el.style.opacity = a.opacity.toFixed(3);
  }
  for (const [id, el] of projCache.entries()) {
    if (!activeIds.has(id)) el.style.opacity = '0';
  }
}

const rendererApi = createGETokRenderer(canvas, updateProjectedLabels);

function refreshLocaleUI() {
  const ui = LOCALE_UI[locale];
  paperBadge.textContent = ui.badge;
  btnAutoplay.textContent = autoplay ? ui.pause : ui.autoplay;
  btnSound.textContent = soundEnabled ? ui.soundOn : ui.soundOff;
  btnCC.textContent = locale === 'zh-CN' ? (ccEnabled ? '字幕开' : '字幕关') : (ccEnabled ? 'CC ON' : 'CC OFF');
  btnQuiz.textContent = ui.quizBtn;
  btnLang.textContent = locale === 'zh-CN' ? 'EN' : '中文';
  scrollHint.textContent = ui.hint;
  chapterBtns.forEach(({ btn, ch }) => {
    btn.querySelector('.chap-label').textContent = `${ch.num} ${locale === 'zh-CN' ? ch.zhName : ch.enName}`;
  });
  if (!quizModal.hidden) renderQuiz();
  lastActIdx = -1;
  lastBeatIdx = -1;
}

function updateDomForTime(t) {
  const actIdx = getActIndex(t);
  const { beat, index: beatIdx } = getBeat(t);
  const ui = LOCALE_UI[locale];
  const hud = ui.hud[actIdx];

  timeReadout.textContent = `${formatClock(t)} / ${formatClock(TOTAL_DURATION)}`;
  scrubberFill.style.width = `${(clamp(t / TOTAL_DURATION) * 100).toFixed(2)}%`;

  diegeticStage.update(t, locale);

  if (beatIdx !== lastBeatIdx) {
    lastBeatIdx = beatIdx;
    subtitleText.textContent = locale === 'zh-CN' ? beat.zh : beat.en;
    subtitleFormula.innerHTML = beat.formula || '';
    subtitleBar.classList.toggle('is-hold', beat.pacing === 'HOLD');
  }

  if (actIdx !== lastActIdx) {
    lastActIdx = actIdx;
    hudStage.textContent = hud.stage;
    hudM1k.textContent = hud.m1k;
    hudM1v.textContent = hud.m1v;
    hudM2k.textContent = hud.m2k;
    hudM2v.textContent = hud.m2v;
    hudM3k.textContent = hud.m3k;
    hudM3v.textContent = hud.m3v;
    chapterBtns.forEach(({ btn, idx }) => btn.classList.toggle('active', idx === actIdx));
  }

  btnQuiz.classList.toggle('active', t >= 153.5);

  const runeEnv = timeEnvelope(t, 65.4, 66.2, 83.6, 84.8);
  runeDock.style.opacity = runeEnv.toFixed(3);
  if (runeEnv > 0.02) {
    const insideLit = t >= 69.4 && t < 83.5;
    const laserLit = t >= 70.0 && t < 83.5;
    const delLit = t >= 74.2 && t < 83.5;
    runeEls.forEach((el, i) => {
      el.className = 'rune-pill';
      if (i === 4 && insideLit) el.classList.add('lit-green');
      if ((i === 2 || i === 6) && laserLit) el.classList.add('lit-cyan');
      if (i === 9 && delLit) el.classList.add('lit-del');
    });
  }

  omniStrip.style.opacity = timeEnvelope(t, 138.8, 139.5, 142.3, 143.1).toFixed(3);
}

window.addEventListener(
  'wheel',
  (e) => {
    if (!quizModal.hidden) return;
    e.preventDefault();
    autoplay = false;
    btnAutoplay.classList.remove('active');
    btnAutoplay.textContent = LOCALE_UI[locale].autoplay;
    targetT = clamp(targetT + e.deltaY * 0.016, 0, TOTAL_DURATION);
  },
  { passive: false }
);

window.addEventListener('pointermove', (e) => {
  mouseNdc.x = (e.clientX / window.innerWidth) * 2 - 1;
  mouseNdc.y = -((e.clientY / window.innerHeight) * 2 - 1);
});

window.addEventListener('keydown', (e) => {
  if (!quizModal.hidden) {
    if (e.code === 'Escape') quizModal.hidden = true;
    return;
  }
  if (e.code === 'Space') {
    e.preventDefault();
    toggleAutoplay();
  } else if (e.code === 'ArrowRight' || e.code === 'ArrowDown') {
    autoplay = false;
    targetT = clamp(targetT + 2.5, 0, TOTAL_DURATION);
  } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp') {
    autoplay = false;
    targetT = clamp(targetT - 2.5, 0, TOTAL_DURATION);
  }
});

scrubberTrack.addEventListener('click', (e) => {
  const rect = scrubberTrack.getBoundingClientRect();
  targetT = clamp((e.clientX - rect.left) / Math.max(1, rect.width)) * TOTAL_DURATION;
  soundEngine.syncToTime(targetT, true);
});

function toggleAutoplay() {
  autoplay = !autoplay;
  if (autoplay && targetT >= TOTAL_DURATION - 0.1) {
    targetT = 0;
    pageTime = 0;
  }
  btnAutoplay.classList.toggle('active', autoplay);
  btnAutoplay.textContent = autoplay ? LOCALE_UI[locale].pause : LOCALE_UI[locale].autoplay;
}

btnAutoplay.addEventListener('click', toggleAutoplay);

btnSound.addEventListener('click', () => {
  soundEnabled = !soundEnabled;
  soundEngine.setEnabled(soundEnabled);
  btnSound.classList.toggle('active', soundEnabled);
  btnSound.textContent = soundEnabled ? LOCALE_UI[locale].soundOn : LOCALE_UI[locale].soundOff;
});

btnLang.addEventListener('click', () => {
  locale = locale === 'zh-CN' ? 'en' : 'zh-CN';
  refreshLocaleUI();
  updateDomForTime(pageTime);
});

window.addEventListener('resize', () => rendererApi.resize());

window.__GETOK_DEBUG__ = {
  setT(seconds) {
    debugMode = true;
    autoplay = false;
    targetT = clamp(seconds, 0, TOTAL_DURATION);
    pageTime = targetT;
    updateDomForTime(pageTime);
    rendererApi.renderAt(pageTime, { x: 0, y: 0 });
  },
  setLocale(lang) {
    locale = lang === 'en' ? 'en' : 'zh-CN';
    refreshLocaleUI();
    updateDomForTime(pageTime);
  },
  getDuration() {
    return TOTAL_DURATION;
  },
  getState() {
    return { pageTime, targetT, actIndex: getActIndex(pageTime), locale, ccEnabled };
  },
};

refreshLocaleUI();
updateDomForTime(0);
rendererApi.renderAt(0, mouseNdc);

let lastNow = performance.now();
function tick(now) {
  requestAnimationFrame(tick);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
  lastNow = now;
  if (debugMode) return;

  if (autoplay) {
    targetT = clamp(targetT + dt, 0, TOTAL_DURATION);
    if (targetT >= TOTAL_DURATION) {
      autoplay = false;
      btnAutoplay.classList.remove('active');
      btnAutoplay.textContent = LOCALE_UI[locale].autoplay;
    }
  }

  const alpha = 1 - Math.exp(-dt * 6.5);
  const delta = clamp(targetT - pageTime, -14.0 * dt, 14.0 * dt);
  pageTime = clamp(pageTime + delta * Math.max(alpha, 0.4), 0, TOTAL_DURATION);
  if (Math.abs(targetT - pageTime) < 0.002) pageTime = targetT;

  soundEngine.syncToTime(pageTime, false);
  updateDomForTime(pageTime);
  rendererApi.renderAt(pageTime, mouseNdc);
}

requestAnimationFrame(tick);
