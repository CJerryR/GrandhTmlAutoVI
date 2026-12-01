import { COPY_BY_LOCALE, DUALVISION_CHAPTERS, DUALVISION_TIMELINE, QUIZ_QUESTIONS } from "./timeline.js";
import { createSoundEngine } from "./audio/soundEngine.js";
import { createDualVisionRenderer } from "./createRenderer.js";

const $ = (id) => document.getElementById(id);

const domRefs = {
  canvas: $("gl"),
  labelsHost: $("labelsHost"),
  domIntroHost: $("domIntroHost"),
  scrubberHit: $("scrubberHit"),
  progressBar: $("progressBar"),
  telemetryBar: $("telemetryBar"),
  subtitleBar: $("subtitleBar"),
  subtitleTag: $("subtitleTag"),
  subtitleLine: $("subtitleLine"),
  codePanel: $("codePanel"),
  codeLines: $("codeLines"),
  chapterRail: $("chapterRail"),
  hudStatus: $("hudStatus"),
  finaleCard: $("finaleCard"),
  finaleSub: $("finaleSub"),
  finaleMeta: $("finaleMeta"),
  btnFinaleQuiz: $("btnFinaleQuiz"),
  entryGate: $("entryGate"),
  gateEyebrow: $("gateEyebrow"),
  gateSub: $("gateSub"),
  gateBtn: $("gateBtn"),
  gateHint: $("gateHint"),
  btnAutoplay: $("btnAutoplay"),
  btnSound: $("btnSound"),
  btnCC: $("btnCC"),
  btnLocale: $("btnLocale"),
  btnQuiz: $("btnQuiz"),
  btnReplay: $("btnReplay"),
  quizModal: $("quizModal"),
  quizTitle: $("quizTitle"),
  quizBody: $("quizBody"),
  quizFeedback: $("quizFeedback"),
  btnQuizClose: $("btnQuizClose"),
};

let locale = "zh-CN";
let ccEnabled = false; // Default OFF per MotionHarness visual-computation standard!
let autoplaying = false;
let autoRaf = 0;
let lastAutoTs = 0;

const soundEngine = createSoundEngine();

function maxScrollY() {
  return Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
}

function getScrollProgress() {
  return Math.min(1, Math.max(0, window.scrollY / maxScrollY()));
}

function scrollToTime(tSec) {
  const frac = Math.min(1, Math.max(0, tSec / DUALVISION_TIMELINE.end));
  window.scrollTo({ top: frac * maxScrollY(), behavior: "instant" });
}

// Build 10-Act Right Chapter Rail
const railBtns = DUALVISION_CHAPTERS.map((ch) => {
  const btn = document.createElement("button");
  btn.innerHTML = `<span>${ch.num} ${ch.name}</span><i></i>`;
  btn.addEventListener("click", () => {
    stopAutoplay();
    scrollToTime(ch.t + 0.4);
  });
  domRefs.chapterRail.appendChild(btn);
  return btn;
});

let lastActiveChapter = -1;

const renderer = createDualVisionRenderer({
  canvas: domRefs.canvas,
  getTargetProgress: getScrollProgress,
  soundEngine,
  domRefs,
  onHudUpdate(chIdx, pageT) {
    domRefs.progressBar.style.width = `${((pageT / DUALVISION_TIMELINE.end) * 100).toFixed(2)}%`;
    if (chIdx !== lastActiveChapter) {
      lastActiveChapter = chIdx;
      railBtns.forEach((b, i) => b.classList.toggle("on", i === chIdx));
    }
  },
});

function setCC(next) {
  ccEnabled = Boolean(next);
  domRefs.subtitleBar.classList.toggle("cc-hidden", !ccEnabled);
  refreshControlLabels();
}

function refreshControlLabels() {
  const c = COPY_BY_LOCALE[locale];
  domRefs.btnAutoplay.textContent = autoplaying ? c.pause : c.autoplay;
  domRefs.btnAutoplay.classList.toggle("active", autoplaying);
  domRefs.btnSound.textContent = soundEngine.isEnabled ? c.soundOn : c.soundOff;
  domRefs.btnSound.classList.toggle("active", soundEngine.isEnabled);
  domRefs.btnCC.textContent = ccEnabled ? c.ccOn : c.ccOff;
  domRefs.btnCC.classList.toggle("active", ccEnabled);
  domRefs.btnLocale.textContent = locale === "zh-CN" ? "EN" : "中文";
  domRefs.btnQuiz.textContent = c.quiz;
  domRefs.btnReplay.textContent = c.replay;
  domRefs.gateEyebrow.textContent = c.eyebrow;
  domRefs.gateSub.textContent = c.gateSub;
  domRefs.gateBtn.textContent = c.gateBtn;
  domRefs.gateHint.textContent = c.gateHint;
  domRefs.quizTitle.textContent = c.quizTitle;
  domRefs.btnQuizClose.textContent = c.quizClose;
}

// Interactive Draggable Progress Scrubber
let scrubbing = false;
const scrubToClientX = (clientX) => {
  const frac = Math.min(1, Math.max(0, clientX / Math.max(1, window.innerWidth)));
  stopAutoplay();
  scrollToTime(frac * DUALVISION_TIMELINE.end);
};
domRefs.scrubberHit.addEventListener("pointerdown", (e) => {
  scrubbing = true;
  scrubToClientX(e.clientX);
});
window.addEventListener("pointermove", (e) => {
  if (scrubbing) scrubToClientX(e.clientX);
});
window.addEventListener("pointerup", () => {
  scrubbing = false;
});

// Interactive 3-Question Self-Check Quiz
function renderQuiz() {
  const isEn = locale === "en";
  domRefs.quizBody.innerHTML = "";
  domRefs.quizFeedback.textContent = isEn
    ? "Select an option to see the mechanism breakdown and paper citation."
    : "点击任意选项，即可查看对应原理解析与论文出处。";

  QUIZ_QUESTIONS.forEach((item) => {
    const data = isEn ? item.en : item.zh;
    const wrap = document.createElement("div");
    wrap.className = "quiz-item";
    const qEl = document.createElement("div");
    qEl.className = "quiz-q";
    qEl.textContent = data.q;
    const optsEl = document.createElement("div");
    optsEl.className = "quiz-opts";

    data.options.forEach((optText, idx) => {
      const btn = document.createElement("button");
      btn.className = "quiz-opt";
      btn.textContent = optText;
      btn.addEventListener("click", () => {
        [...optsEl.children].forEach((b) => b.classList.remove("correct", "wrong"));
        const isRight = idx === data.correct;
        btn.classList.add(isRight ? "correct" : "wrong");
        if (!isRight) optsEl.children[data.correct]?.classList.add("correct");
        domRefs.quizFeedback.textContent = `${isRight ? (isEn ? "✓ Correct — " : "✓ 回答正确 — ") : isEn ? "✗ Not quite — " : "✗ 再核对一下 — "}${data.explain}`;
      });
      optsEl.appendChild(btn);
    });

    wrap.append(qEl, optsEl);
    domRefs.quizBody.appendChild(wrap);
  });
}

function openQuiz() {
  stopAutoplay();
  renderQuiz();
  domRefs.quizModal.classList.remove("hidden");
}
function closeQuiz() {
  domRefs.quizModal.classList.add("hidden");
}

domRefs.btnQuiz.addEventListener("click", openQuiz);
domRefs.btnFinaleQuiz.addEventListener("click", openQuiz);
domRefs.btnQuizClose.addEventListener("click", closeQuiz);
domRefs.quizModal.addEventListener("click", (e) => {
  if (e.target === domRefs.quizModal) closeQuiz();
});

// 1:1 Real-time Autoplay
function startAutoplay() {
  if (autoplaying) return;
  autoplaying = true;
  lastAutoTs = performance.now();
  refreshControlLabels();

  const tick = (now) => {
    if (!autoplaying) return;
    const dt = Math.min(0.05, (now - lastAutoTs) / 1000);
    lastAutoTs = now;
    const nextY = window.scrollY + (dt / DUALVISION_TIMELINE.end) * maxScrollY();
    if (nextY >= maxScrollY()) {
      window.scrollTo(0, maxScrollY());
      stopAutoplay();
      return;
    }
    window.scrollTo(0, nextY);
    autoRaf = requestAnimationFrame(tick);
  };
  autoRaf = requestAnimationFrame(tick);
}

function stopAutoplay() {
  if (!autoplaying) return;
  autoplaying = false;
  cancelAnimationFrame(autoRaf);
  refreshControlLabels();
}

window.addEventListener("wheel", stopAutoplay, { passive: true });
window.addEventListener("touchstart", stopAutoplay, { passive: true });

domRefs.btnAutoplay.addEventListener("click", () => {
  if (autoplaying) stopAutoplay();
  else startAutoplay();
});

domRefs.btnSound.addEventListener("click", async () => {
  if (soundEngine.isEnabled) soundEngine.disable();
  else await soundEngine.enable();
  refreshControlLabels();
});

domRefs.btnCC.addEventListener("click", () => setCC(!ccEnabled));

domRefs.btnLocale.addEventListener("click", () => {
  locale = locale === "zh-CN" ? "en" : "zh-CN";
  renderer.setLocale(locale);
  refreshControlLabels();
  if (!domRefs.quizModal.classList.contains("hidden")) renderQuiz();
});

domRefs.btnReplay.addEventListener("click", () => {
  stopAutoplay();
  scrollToTime(0);
  renderer.jump();
  startAutoplay();
});

domRefs.gateBtn.addEventListener("click", async () => {
  domRefs.entryGate.classList.add("hidden");
  await soundEngine.enable();
  refreshControlLabels();
  startAutoplay();
});

window.addEventListener("keydown", (e) => {
  if (e.code === "Escape" && !domRefs.quizModal.classList.contains("hidden")) {
    closeQuiz();
    return;
  }
  if (e.code === "Space") {
    e.preventDefault();
    if (!domRefs.entryGate.classList.contains("hidden")) domRefs.gateBtn.click();
    else if (autoplaying) stopAutoplay();
    else startAutoplay();
  } else if (e.code === "ArrowRight" || e.code === "ArrowDown") {
    const next = Math.min(DUALVISION_CHAPTERS.length - 1, lastActiveChapter + 1);
    stopAutoplay();
    scrollToTime(DUALVISION_CHAPTERS[next].t + 0.4);
  } else if (e.code === "ArrowLeft" || e.code === "ArrowUp") {
    const prev = Math.max(0, lastActiveChapter - 1);
    stopAutoplay();
    scrollToTime(DUALVISION_CHAPTERS[prev].t + 0.4);
  }
});

// Deterministic debug/export hook (both __APP_DEBUG__ and __DUALVISION_DEBUG__ aliases)
const debugApi = {
  setT(seconds) {
    stopAutoplay();
    domRefs.entryGate.classList.add("hidden");
    renderer.setDebugT(seconds);
  },
  setLocale(loc) {
    locale = loc === "en" ? "en" : "zh-CN";
    renderer.setLocale(locale);
    refreshControlLabels();
  },
  setCC,
  clearDebugT() {
    renderer.setDebugT(null);
  },
  getT() {
    return renderer.pageTime;
  },
  duration: DUALVISION_TIMELINE.end,
};
window.__APP_DEBUG__ = debugApi;
window.__DUALVISION_DEBUG__ = debugApi;

refreshControlLabels();
