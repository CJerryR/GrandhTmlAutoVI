/**
 * HUDController — Frosted glassmorphism HUD, 3-part bottom dock (segmented beats,
 * keyframe dots, cyan gate diamonds, hover preview), Chapter drawer, Dev QC drawer
 * (?dev=1 or D key), and 2.5s auto-hide with 4 strict anti-false-hide exceptions.
 *
 * In ?export=1 mode: does NOT mount #hud topbar/bottomdock and never runs auto-hide.
 */

function formatTime(sec) {
  const s = Math.max(0, Number(sec) || 0);
  const mins = Math.floor(s / 60);
  const rem = s - mins * 60;
  return `${String(mins).padStart(2, '0')}:${rem < 10 ? '0' : ''}${rem.toFixed(1)}`;
}

const SPEED_OPTIONS = [0.75, 1.0, 1.5, 2.0];

export class HUDController {
  constructor(player, { infoEl, hudEl }) {
    this.player = player;
    this.infoEl = infoEl;
    this.hudEl = hudEl;

    this._idleTimer = null;
    this._hudHovered = false;
    this._chapterOpen = false;
    this._devOpen = Boolean(player.devMode);
    this._showCaptions = player.isExportMode ? Boolean(player.exportShowCaptions) : true;
    this._speedIdx = 1; // 1.0x
    this._muted = false;
    this._scrubbing = false;
    this._lastPaused = null;
    this._lastGateLocked = null;
    this._disposers = [];

    this._buildInfoLayer();
    if (!player.isExportMode) {
      this._buildHUD();
      this._bindAutoHide();
      this._bindKeyboard();
    }
  }

  _buildInfoLayer() {
    this.infoEl.innerHTML = '';

    // Persistent Gate Guidance Capsule (Layer 3)
    this.gateCapsuleEl = document.createElement('div');
    this.gateCapsuleEl.className = 'pp-gate-capsule pp-glass-island';
    this.gateCapsuleEl.innerHTML = `
      <span class="pp-gate-badge"><span class="pp-gate-diamond"></span>GATE</span>
      <span class="pp-gate-prompt"></span>
      <button type="button" class="pp-gate-skip-btn"></button>
    `;
    this.gatePromptEl = this.gateCapsuleEl.querySelector('.pp-gate-prompt');
    this.gateSkipBtn = this.gateCapsuleEl.querySelector('.pp-gate-skip-btn');
    this.gateSkipBtn.addEventListener('click', () => {
      this.player.unlockGate({ skipped: true });
    });

    // Centered Subtitle Bar
    this.subtitleEl = document.createElement('div');
    this.subtitleEl.className = 'pp-subtitle';
    if (!this._showCaptions) {
      this.subtitleEl.classList.add('is-hidden');
    }

    this.infoEl.appendChild(this.gateCapsuleEl);
    this.infoEl.appendChild(this.subtitleEl);
  }

  _buildHUD() {
    const tl = this.player.timeline;
    this.hudEl.innerHTML = '';

    // 0. Hidden SVG Optical Refraction Filter (Liquid Glass feDisplacementMap lensing)
    const svgFilter = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svgFilter.setAttribute('aria-hidden', 'true');
    svgFilter.style.cssText = 'position:absolute;width:0;height:0;pointer-events:none;';
    svgFilter.innerHTML = `
      <defs>
        <filter id="pp-liquid-refract" x="-8%" y="-8%" width="116%" height="116%" color-interpolation-filters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.012 0.018" numOctaves="2" seed="7" result="noise" />
          <feGaussianBlur in="noise" stdDeviation="3.2" result="softNoise" />
          <feDisplacementMap in="SourceGraphic" in2="softNoise" scale="11" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    `;
    this.hudEl.appendChild(svgFilter);

    // 1. Top Floating Capsule Bar (Split Left + Right Liquid Glass Droplets)
    const backMode = this.player.galleryBackUrl;
    const backHtml = backMode
      ? backMode === 'modal'
        ? `<button type="button" class="pp-btn pp-back-btn" data-act="back">← ${this.player.lang === 'zh' ? '展厅' : 'Gallery'}</button>`
        : `<a class="pp-btn pp-back-btn" href="${backMode}" style="text-decoration:none;">← ${this.player.lang === 'zh' ? '展厅' : 'Gallery'}</a>`
      : '';
    this.topbarEl = document.createElement('header');
    this.topbarEl.className = 'pp-topbar';
    this.topbarEl.innerHTML = `
      <div class="pp-top-left pp-glass-island">
        ${backHtml}
        <span class="pp-paper-title"></span>
        <span class="pp-chapter-pill"></span>
      </div>
      <div class="pp-top-center">
        <span class="pp-telemetry pp-glass-island is-empty"></span>
      </div>
      <div class="pp-top-right pp-glass-island">
        <button type="button" class="pp-btn" data-act="lang">中 / EN</button>
        <button type="button" class="pp-btn is-active" data-act="cc">CC</button>
        <button type="button" class="pp-btn" data-act="chapters">目录</button>
        <button type="button" class="pp-btn ${this._devOpen ? 'is-active' : ''}" data-act="dev">Dev</button>
      </div>
    `;

    this.paperTitleEl = this.topbarEl.querySelector('.pp-paper-title');
    this.chapterPillEl = this.topbarEl.querySelector('.pp-chapter-pill');
    this.telemetryEl = this.topbarEl.querySelector('.pp-telemetry');
    this.langBtn = this.topbarEl.querySelector('[data-act="lang"]');
    this.ccBtn = this.topbarEl.querySelector('[data-act="cc"]');
    this.chaptersBtn = this.topbarEl.querySelector('[data-act="chapters"]');
    this.devBtn = this.topbarEl.querySelector('[data-act="dev"]');

    // 2. Bottom 3-part Control Dock (Split Left + Center + Right Liquid Glass Droplets)
    this.bottomdockEl = document.createElement('footer');
    this.bottomdockEl.className = 'pp-bottomdock';
    this.bottomdockEl.innerHTML = `
      <div class="pp-dock-left pp-glass-island">
        <button type="button" class="pp-btn pp-btn-icon" data-act="play" title="Play / Pause (Space)">▶</button>
        <button type="button" class="pp-btn pp-btn-icon" data-act="prev" title="Previous Beat (←)">⏮</button>
        <button type="button" class="pp-btn pp-btn-icon" data-act="next" title="Next Beat (→)">⏭</button>
        <span class="pp-timecode">00:00.0 / ${formatTime(tl.totalDuration)}</span>
      </div>
      <div class="pp-dock-center pp-glass-island">
        <div class="pp-segments"></div>
        <div class="pp-hover-tip"></div>
      </div>
      <div class="pp-dock-right pp-glass-island">
        <button type="button" class="pp-btn" data-act="speed">1.0x</button>
        <button type="button" class="pp-btn pp-btn-icon" data-act="mute" title="Mute / Unmute">🔊</button>
        <button type="button" class="pp-btn pp-btn-icon" data-act="fs" title="Fullscreen (F)">⛶</button>
      </div>
    `;

    this.playBtn = this.bottomdockEl.querySelector('[data-act="play"]');
    this.prevBtn = this.bottomdockEl.querySelector('[data-act="prev"]');
    this.nextBtn = this.bottomdockEl.querySelector('[data-act="next"]');
    this.timecodeEl = this.bottomdockEl.querySelector('.pp-timecode');
    this.dockCenterEl = this.bottomdockEl.querySelector('.pp-dock-center');
    this.segmentsEl = this.bottomdockEl.querySelector('.pp-segments');
    this.hoverTipEl = this.bottomdockEl.querySelector('.pp-hover-tip');
    this.speedBtn = this.bottomdockEl.querySelector('[data-act="speed"]');
    this.muteBtn = this.bottomdockEl.querySelector('[data-act="mute"]');
    this.fsBtn = this.bottomdockEl.querySelector('[data-act="fs"]');

    // Build segmented progress bar
    this._segNodes = [];
    this._gateMarkers = new Map();
    const total = Math.max(0.001, tl.totalDuration);

    tl.beats.forEach((beat) => {
      const dur = Math.max(0.05, beat.t1 - beat.t0);
      const seg = document.createElement('div');
      seg.className = 'pp-seg';
      seg.style.flex = String(dur / total);
      seg.dataset.beatId = beat.id;

      const fill = document.createElement('div');
      fill.className = 'pp-seg-fill';
      seg.appendChild(fill);

      if (Array.isArray(beat.keyframes)) {
        beat.keyframes.forEach((kf) => {
          const pct = Math.max(0, Math.min(1, (kf - beat.t0) / dur)) * 100;
          const dot = document.createElement('span');
          dot.className = 'pp-marker-kf';
          dot.style.left = `${pct.toFixed(2)}%`;
          seg.appendChild(dot);
        });
      }

      if (beat.gate) {
        const gp = beat.gate.triggerP !== undefined ? beat.gate.triggerP : 0.15;
        const diamond = document.createElement('span');
        diamond.className = 'pp-marker-gate';
        diamond.style.left = `${(gp * 100).toFixed(2)}%`;
        seg.appendChild(diamond);
        this._gateMarkers.set(beat.id, diamond);
      }

      this.segmentsEl.appendChild(seg);
      this._segNodes.push({ beat, seg, fill });
    });

    // 3. Chapter Drawer
    this.chapterDrawerEl = document.createElement('aside');
    this.chapterDrawerEl.className = 'pp-chapter-drawer pp-glass-island';
    this._renderChapterDrawer();

    // 4. Research QC Dev Drawer
    this.devDrawerEl = document.createElement('aside');
    this.devDrawerEl.className = `pp-dev-drawer pp-glass-island ${this._devOpen ? 'is-open' : ''}`;
    this.devDrawerEl.innerHTML = `
      <div class="pp-drawer-header">
        <span>TVG Research QC Inspector</span>
        <span style="color:#38bdf8;font-family:var(--pp-font-mono);">D</span>
      </div>
      <div class="pp-dev-grid">
        <div class="pp-dev-cell"><div class="pp-dev-label">Time (t)</div><div class="pp-dev-val" data-dev="t">0.000s</div></div>
        <div class="pp-dev-cell"><div class="pp-dev-label">localP</div><div class="pp-dev-val" data-dev="localP">0.000</div></div>
        <div class="pp-dev-cell"><div class="pp-dev-label">beatId</div><div class="pp-dev-val" data-dev="beatId">-</div></div>
        <div class="pp-dev-cell"><div class="pp-dev-label">sceneId</div><div class="pp-dev-val" data-dev="sceneId">-</div></div>
        <div class="pp-dev-cell"><div class="pp-dev-label">pacing</div><div class="pp-dev-val" data-dev="pacing">-</div></div>
        <div class="pp-dev-cell"><div class="pp-dev-label">gate</div><div class="pp-dev-val" data-dev="gate">none</div></div>
      </div>
      <div class="pp-dev-box">
        <div class="pp-dev-label">Keyframes (click to jump)</div>
        <div class="pp-dev-kfs" data-dev="kfs"></div>
      </div>
      <div class="pp-dev-box">
        <div class="pp-dev-label">visualAction (Mute-Test Ground Truth)</div>
        <div class="pp-dev-visual" data-dev="visualAction">-</div>
      </div>
      <button type="button" class="pp-dev-download">⬇ 一键下载 TVG 标注 JSON</button>
    `;
    this.devFields = {
      t: this.devDrawerEl.querySelector('[data-dev="t"]'),
      localP: this.devDrawerEl.querySelector('[data-dev="localP"]'),
      beatId: this.devDrawerEl.querySelector('[data-dev="beatId"]'),
      sceneId: this.devDrawerEl.querySelector('[data-dev="sceneId"]'),
      pacing: this.devDrawerEl.querySelector('[data-dev="pacing"]'),
      gate: this.devDrawerEl.querySelector('[data-dev="gate"]'),
      kfs: this.devDrawerEl.querySelector('[data-dev="kfs"]'),
      visualAction: this.devDrawerEl.querySelector('[data-dev="visualAction"]'),
    };
    this.devDrawerEl.querySelector('.pp-dev-download').addEventListener('click', () => {
      this.player.exportBridge.downloadMetadata();
    });

    this.hudEl.appendChild(this.topbarEl);
    this.hudEl.appendChild(this.bottomdockEl);
    this.hudEl.appendChild(this.chapterDrawerEl);
    this.hudEl.appendChild(this.devDrawerEl);

    this._bindControls();
  }

  _renderChapterDrawer() {
    const tl = this.player.timeline;
    const lang = this.player.lang;
    this.chapterDrawerEl.innerHTML = `<div class="pp-drawer-header"><span>${lang === 'zh' ? '章节目录' : 'Chapters'}</span><span>${tl.beats.length} beats</span></div>`;
    this._chapterItems = new Map();
    tl.beats.forEach((b, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'pp-beat-item';
      const titleText = typeof b.title === 'object' ? (b.title[lang] || b.title.en || b.id) : (b.title || b.id);
      btn.innerHTML = `
        <span>${String(idx + 1).padStart(2, '0')} · ${titleText}${b.gate ? ' ◆' : ''}</span>
        <span class="pp-beat-item-meta">${formatTime(b.t0)}</span>
      `;
      btn.addEventListener('click', () => {
        this.player.seek(b.t0 + 0.01);
        this._toggleChapters(false);
      });
      this.chapterDrawerEl.appendChild(btn);
      this._chapterItems.set(b.id, btn);
    });
  }

  _bindControls() {
    const backBtn = this.topbarEl.querySelector('[data-act="back"]');
    if (backBtn) {
      backBtn.addEventListener('click', () => {
        window.parent?.postMessage({ type: 'paperplay:close-theater' }, '*');
      });
    }
    this.playBtn.addEventListener('click', () => this.player.togglePlay());
    this.prevBtn.addEventListener('click', () => this.player.prevBeat());
    this.nextBtn.addEventListener('click', () => this.player.nextBeat());

    this.langBtn.addEventListener('click', () => {
      this.player.setLang(this.player.lang === 'zh' ? 'en' : 'zh');
      this._renderChapterDrawer();
      this.sync(this.player.getState());
    });

    this.ccBtn.addEventListener('click', () => {
      this._showCaptions = !this._showCaptions;
      this.ccBtn.classList.toggle('is-active', this._showCaptions);
      this.subtitleEl.classList.toggle('is-hidden', !this._showCaptions);
    });

    this.chaptersBtn.addEventListener('click', () => this._toggleChapters());
    this.devBtn.addEventListener('click', () => this.toggleDev());

    this.speedBtn.addEventListener('click', () => {
      this._speedIdx = (this._speedIdx + 1) % SPEED_OPTIONS.length;
      const rate = SPEED_OPTIONS[this._speedIdx];
      this.player.setPlaybackRate(rate);
      this.speedBtn.textContent = `${rate.toFixed(rate % 1 === 0 ? 1 : 2)}x`;
    });

    this.muteBtn.addEventListener('click', () => {
      this._muted = !this._muted;
      this.player.setMuted(this._muted);
      this.muteBtn.textContent = this._muted ? '🔇' : '🔊';
    });

    this.fsBtn.addEventListener('click', () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    });

    // Progress bar hover + click/drag scrub
    const timeFromPointer = (clientX) => {
      const rect = this.segmentsEl.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
      return { ratio, t: ratio * this.player.timeline.totalDuration };
    };

    this.dockCenterEl.addEventListener('pointermove', (e) => {
      const { ratio, t } = timeFromPointer(e.clientX);
      const beat = this.player.findBeatAt(t);
      const lang = this.player.lang;
      const title = beat ? (typeof beat.title === 'object' ? (beat.title[lang] || beat.title.en || beat.id) : (beat.title || beat.id)) : '';
      this.hoverTipEl.innerHTML = `<span class="pp-hover-tip-time">${formatTime(t)}</span>${title}`;
      this.hoverTipEl.style.left = `${(ratio * 100).toFixed(2)}%`;
      this.hoverTipEl.classList.add('is-visible');
      if (this._scrubbing) {
        this.player.seek(t, { fromUserScrub: true });
      }
    });

    this.dockCenterEl.addEventListener('pointerleave', () => {
      if (!this._scrubbing) this.hoverTipEl.classList.remove('is-visible');
    });

    this.dockCenterEl.addEventListener('pointerdown', (e) => {
      this._scrubbing = true;
      this.dockCenterEl.setPointerCapture?.(e.pointerId);
      const { t } = timeFromPointer(e.clientX);
      this.player.seek(t, { fromUserScrub: true });
    });

    const endScrub = () => {
      if (this._scrubbing) {
        this._scrubbing = false;
        this.hoverTipEl.classList.remove('is-visible');
      }
    };
    window.addEventListener('pointerup', endScrub);
    this._disposers.push(() => window.removeEventListener('pointerup', endScrub));
  }

  _toggleChapters(force) {
    this._chapterOpen = force !== undefined ? force : !this._chapterOpen;
    if (this._chapterOpen && this._devOpen) {
      this._devOpen = false;
      this.devDrawerEl.classList.remove('is-open');
      this.devBtn.classList.remove('is-active');
    }
    this.chapterDrawerEl.classList.toggle('is-open', this._chapterOpen);
    this.chaptersBtn.classList.toggle('is-active', this._chapterOpen);
    this.wakeHUD();
  }

  toggleDev(force) {
    if (this.player.isExportMode) return;
    this._devOpen = force !== undefined ? force : !this._devOpen;
    if (this._devOpen && this._chapterOpen) {
      this._chapterOpen = false;
      this.chapterDrawerEl.classList.remove('is-open');
      this.chaptersBtn.classList.remove('is-active');
    }
    this.devDrawerEl.classList.toggle('is-open', this._devOpen);
    this.devBtn.classList.toggle('is-active', this._devOpen);
    this.wakeHUD();
  }

  _bindAutoHide() {
    const hoverTargets = [
      this.topbarEl.querySelector('.pp-top-left'),
      this.topbarEl.querySelector('.pp-top-right'),
      this.telemetryEl,
      this.bottomdockEl.querySelector('.pp-dock-left'),
      this.dockCenterEl,
      this.bottomdockEl.querySelector('.pp-dock-right'),
      this.chapterDrawerEl,
      this.devDrawerEl,
    ].filter(Boolean);
    hoverTargets.forEach((el) => {
      const enter = () => {
        this._hudHovered = true;
        el.style.setProperty('--lg-sheen', '1');
        this.wakeHUD();
      };
      const move = (e) => {
        const r = el.getBoundingClientRect();
        el.style.setProperty('--lg-x', `${(e.clientX - r.left).toFixed(1)}px`);
        el.style.setProperty('--lg-y', `${(e.clientY - r.top).toFixed(1)}px`);
      };
      const down = () => {
        el.classList.add('is-squishing');
      };
      const release = () => {
        el.classList.remove('is-squishing');
      };
      const leave = () => {
        this._hudHovered = false;
        el.style.setProperty('--lg-sheen', '0');
        el.classList.remove('is-squishing');
        this._scheduleAutoHide();
      };
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', release);
      el.addEventListener('pointercancel', release);
      el.addEventListener('pointerleave', leave);
    });

    const onActivity = () => this.wakeHUD();
    ['mousemove', 'mousedown', 'pointerdown', 'wheel', 'keydown'].forEach((evt) => {
      window.addEventListener(evt, onActivity, { passive: true });
      this._disposers.push(() => window.removeEventListener(evt, onActivity));
    });

    this._scheduleAutoHide();
  }

  _bindKeyboard() {
    const onKey = (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      if (e.code === 'Escape' && this.player.galleryBackUrl === 'modal') {
        window.parent?.postMessage({ type: 'paperplay:close-theater' }, '*');
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        this.player.togglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        this.player.nextBeat();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        this.player.prevBeat();
      } else if (e.key === 'd' || e.key === 'D') {
        this.toggleDev();
      } else if (e.key === 'c' || e.key === 'C') {
        this.ccBtn.click();
      } else if (e.key === 'l' || e.key === 'L') {
        this.langBtn.click();
      } else if (e.key === 'f' || e.key === 'F') {
        this.fsBtn.click();
      }
    };
    window.addEventListener('keydown', onKey);
    this._disposers.push(() => window.removeEventListener('keydown', onKey));
  }

  wakeHUD() {
    if (this.player.isExportMode) return;
    document.body.classList.remove('pp-hud-hidden');
    this._scheduleAutoHide();
  }

  _scheduleAutoHide() {
    if (this.player.isExportMode) return;
    clearTimeout(this._idleTimer);

    // Exceptions 1 & 2: Never hide while hovering HUD, drawers open, or manually paused (not gate-locked)
    const state = this.player.getState();
    const isManualPause = state.paused && !state.gateLocked;
    if (this._hudHovered || this._chapterOpen || this._devOpen || isManualPause) {
      document.body.classList.remove('pp-hud-hidden');
      return;
    }

    // Exception 3: During gateLocked, top/bottom HUD MAY fade out to give full stage,
    // while .pp-gate-capsule in #overlay-info stays permanently visible!
    this._idleTimer = setTimeout(() => {
      const s = this.player.getState();
      if (this._hudHovered || this._chapterOpen || this._devOpen) return;
      if (s.paused && !s.gateLocked) return;
      document.body.classList.add('pp-hud-hidden');
    }, 2500);
  }

  sync(state) {
    const tl = this.player.timeline;
    const beat = state.beat;
    const lang = state.lang;

    // Subtitle update
    const capText = beat?.caption ? (beat.caption[lang] || beat.caption.zh || beat.caption.en || '') : '';
    this.subtitleEl.textContent = capText;
    this.subtitleEl.classList.toggle('is-hidden', !this._showCaptions || !capText);

    // Gate capsule (Layer 3 — always visible when gateLocked, never in export mode)
    if (!this.player.isExportMode && state.gateLocked && beat?.gate) {
      const promptObj = beat.gate.prompt || {};
      this.gatePromptEl.textContent = typeof promptObj === 'string' ? promptObj : (promptObj[lang] || promptObj.zh || promptObj.en || '');
      this.gateSkipBtn.textContent = lang === 'zh' ? '跳过 / 看演示' : 'Skip / Watch Demo';
      this.gateCapsuleEl.classList.add('is-visible');
    } else {
      this.gateCapsuleEl.classList.remove('is-visible');
    }

    if (this.player.isExportMode) return;

    // Top bar
    const titleObj = tl.title || {};
    this.paperTitleEl.textContent = typeof titleObj === 'string' ? titleObj : (titleObj[lang] || titleObj.zh || titleObj.en || tl.paperId);
    const beatTitle = beat ? (typeof beat.title === 'object' ? (beat.title[lang] || beat.title.en || beat.id) : (beat.title || beat.id)) : '';
    this.chapterPillEl.textContent = beat?.chapter ? `${beat.chapter} · ${beatTitle}` : beatTitle;

    if (beat?.telemetry) {
      this.telemetryEl.textContent = beat.telemetry;
      this.telemetryEl.classList.remove('is-empty');
    } else {
      this.telemetryEl.textContent = '';
      this.telemetryEl.classList.add('is-empty');
    }

    this.langBtn.textContent = lang === 'zh' ? '中 / EN' : 'EN / 中';

    // Bottom dock
    this.playBtn.textContent = state.paused ? '▶' : '⏸';
    this.timecodeEl.textContent = `${formatTime(state.t)} / ${formatTime(tl.totalDuration)}`;

    for (let i = 0; i < this._segNodes.length; i++) {
      const { beat: b, fill } = this._segNodes[i];
      let pct = 0;
      if (state.t >= b.t1) pct = 100;
      else if (state.t > b.t0) pct = ((state.t - b.t0) / Math.max(0.001, b.t1 - b.t0)) * 100;
      fill.style.width = `${pct.toFixed(2)}%`;

      const gateDot = this._gateMarkers.get(b.id);
      if (gateDot) {
        gateDot.classList.toggle('is-unlocked', this.player.unlockedGates.has(b.id));
      }
    }

    if (this._chapterItems) {
      this._chapterItems.forEach((btn, id) => {
        btn.classList.toggle('is-current', beat && beat.id === id);
      });
    }

    // Dev QC drawer
    if (this._devOpen && this.devFields) {
      this.devFields.t.textContent = `${state.t.toFixed(3)}s`;
      this.devFields.localP.textContent = state.localP.toFixed(4);
      this.devFields.beatId.textContent = beat ? beat.id : '-';
      this.devFields.sceneId.textContent = beat ? beat.sceneId : '-';
      this.devFields.pacing.textContent = beat?.pacing || '-';
      this.devFields.gate.textContent = beat?.gate
        ? `${beat.gate.type} (${state.gateLocked ? 'LOCKED' : this.player.unlockedGates.has(beat.id) ? 'UNLOCKED' : 'ARMED'})`
        : 'none';
      this.devFields.visualAction.textContent = beat?.visualAction || '(missing visualAction)';

      const kfs = Array.isArray(beat?.keyframes) ? beat.keyframes : [];
      if (this._lastDevBeatId !== beat?.id) {
        this._lastDevBeatId = beat?.id;
        this.devFields.kfs.innerHTML = '';
        kfs.forEach((kf) => {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = 'pp-kf-chip';
          chip.dataset.kf = String(kf);
          chip.textContent = `${Number(kf).toFixed(2)}s`;
          chip.addEventListener('click', () => this.player.seek(Number(kf)));
          this.devFields.kfs.appendChild(chip);
        });
      }
      this.devFields.kfs.querySelectorAll('.pp-kf-chip').forEach((chip) => {
        const kf = Number(chip.dataset.kf);
        chip.classList.toggle('is-hit', Math.abs(state.t - kf) < 0.2);
      });
    }

    // Only reschedule auto-hide when play/pause or gate state changes (never reset every frame)
    if (state.paused !== this._lastPaused || state.gateLocked !== this._lastGateLocked) {
      this._lastPaused = state.paused;
      this._lastGateLocked = state.gateLocked;
      this._scheduleAutoHide();
    }
  }

  dispose() {
    clearTimeout(this._idleTimer);
    this._disposers.forEach((fn) => fn());
    this._disposers = [];
  }
}
