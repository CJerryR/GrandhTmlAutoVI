/**
 * TimelinePlayer — Rendering-agnostic PaperPlay Core Engine.
 * Supports:
 *   1. Interactive teaching mode (default): smooth damped wheel scrubbing, playback speed,
 *      Interactive Gate locking & unlocking.
 *   2. Headless export mode (?export=1): zero wheel/pointer/keydown listeners, zero rAF,
 *      zero Web Audio, zero HUD, deterministic synchronous seek(t) + auto-demo on gates.
 *   3. Research QC mode (?dev=1 or D key): live visualAction & keyframe inspection + TVG export.
 */

import { AnnotationOverlay } from './AnnotationOverlay.js';
import { HUDController } from './HUDController.js';
import { ExportBridge } from './ExportBridge.js';

function clamp(v, min, max) {
  return v < min ? min : v > max ? max : v;
}

export class TimelinePlayer {
  constructor({
    cartridge,
    stageEl,
    annotationsEl,
    infoEl,
    hudEl,
    mode = 'interactive',
    devMode = false,
    lang = 'zh',
    exportShowCaptions = false,
    galleryBackUrl = null,
  }) {
    if (!cartridge || !cartridge.timeline || !Array.isArray(cartridge.timeline.beats)) {
      throw new Error('TimelinePlayer: cartridge.timeline.beats is required.');
    }

    this.cartridge = cartridge;
    this.timeline = cartridge.timeline;
    this.galleryBackUrl = galleryBackUrl;
    this.sceneMap = new Map();
    const scenesList = Array.isArray(cartridge.scenes)
      ? cartridge.scenes
      : Object.values(cartridge.scenes || {});
    scenesList.forEach((s) => {
      if (s && s.id) this.sceneMap.set(s.id, s);
    });

    this.stageEl = stageEl;
    this.mode = mode === 'export' ? 'export' : 'interactive';
    this.isExportMode = this.mode === 'export';
    this.devMode = !this.isExportMode && Boolean(devMode);
    this.exportShowCaptions = exportShowCaptions;
    this.lang = lang === 'en' ? 'en' : 'zh';

    this.t = 0;
    this.paused = this.isExportMode ? true : false;
    this.playbackRate = 1.0;
    this.muted = false;

    // Interactive Gate state
    this.gateLocked = false;
    this.activeGateBeatId = null;
    this.unlockedGates = new Set();
    this._gateAutoDemoBeatId = null;

    // Wheel damping state (interactive mode only)
    this._wheelVelocity = 0;
    this._rafId = null;
    this._lastFrameMs = null;
    this._disposers = [];

    // Active scene tracking
    this._activeSceneId = null;
    this._activeScene = null;

    // Subsystems
    this.annotations = new AnnotationOverlay(annotationsEl);
    this.hud = new HUDController(this, { infoEl, hudEl });

    let resolveReady;
    this.ready = new Promise((res) => {
      resolveReady = res;
    });
    this._resolveReady = resolveReady;

    this.exportBridge = new ExportBridge(this);

    if (!this.isExportMode) {
      this._bindInteractiveEvents();
    }
  }

  async init() {
    await this.seek(0);
    this._resolveReady(window.__PLAYER__);
    if (!this.isExportMode) {
      this._startLoop();
    }
    return this;
  }

  _bindInteractiveEvents() {
    const onWheel = (e) => {
      // Release wheel hijacking when gate is locked so #stage scene owns pointer/wheel
      if (this.gateLocked) return;
      if (e.target && e.target.closest && e.target.closest('.pp-chapter-drawer, .pp-dev-drawer')) {
        return;
      }
      e.preventDefault();
      const delta = clamp(e.deltaY, -180, 180);
      this._wheelVelocity += delta * 0.012;
      this.hud.wakeHUD();
    };

    const onResize = () => {
      if (this._activeScene && typeof this._activeScene.resize === 'function') {
        this._activeScene.resize(window.innerWidth, window.innerHeight);
      }
      this._renderCurrentFrame();
    };

    window.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('resize', onResize);
    this._disposers.push(() => window.removeEventListener('wheel', onWheel));
    this._disposers.push(() => window.removeEventListener('resize', onResize));
  }

  _startLoop() {
    if (this.isExportMode || this._rafId !== null) return;
    this._lastFrameMs = performance.now();

    const tick = (nowMs) => {
      this._rafId = requestAnimationFrame(tick);
      const dt = Math.min(0.05, Math.max(0, (nowMs - this._lastFrameMs) / 1000));
      this._lastFrameMs = nowMs;

      if (this.gateLocked) {
        this._wheelVelocity = 0;
        // Re-render scene in gate-locked mode so user drag interactions update smoothly
        this._renderCurrentFrame();
        return;
      }

      let nextT = this.t;
      let changed = false;

      // Apply smooth wheel damping
      if (Math.abs(this._wheelVelocity) > 0.0005) {
        nextT += this._wheelVelocity * dt * 6.5;
        this._wheelVelocity *= Math.pow(0.06, dt);
        changed = true;
      } else {
        this._wheelVelocity = 0;
      }

      // Normal playback advance
      if (!this.paused) {
        nextT += dt * this.playbackRate;
        changed = true;
      }

      if (changed) {
        const clamped = clamp(nextT, 0, this.timeline.totalDuration);
        const crossedGate = this._checkGateTrigger(this.t, clamped);
        if (crossedGate) {
          this.t = crossedGate.lockT;
          this._enterGate(crossedGate.beat);
          return;
        }
        this.t = clamped;
        if (this.t >= this.timeline.totalDuration && !this.paused && this._wheelVelocity >= 0) {
          this.paused = true;
        }
        this._renderCurrentFrame();
      }
    };

    this._rafId = requestAnimationFrame(tick);
  }

  _checkGateTrigger(prevT, nextT) {
    if (this.isExportMode || nextT <= prevT) return null;
    for (let i = 0; i < this.timeline.beats.length; i++) {
      const b = this.timeline.beats[i];
      if (!b.gate || this.unlockedGates.has(b.id)) continue;
      const triggerP = b.gate.triggerP !== undefined ? b.gate.triggerP : 0.15;
      const lockT = b.t0 + (b.t1 - b.t0) * triggerP;
      if (prevT <= lockT && nextT >= lockT) {
        return { beat: b, lockT };
      }
    }
    return null;
  }

  _enterGate(beat) {
    this.gateLocked = true;
    this.activeGateBeatId = beat.id;
    this._wheelVelocity = 0;
    this._renderCurrentFrame();

    const unlock = (opts = {}) => this.unlockGate(opts);
    if (this._activeScene && typeof this._activeScene.onGateEnter === 'function') {
      this._activeScene.onGateEnter(beat.gate, unlock, this._buildSceneCtx(beat));
    }
    this.hud.sync(this.getState());
  }

  unlockGate({ skipped = false } = {}) {
    if (!this.gateLocked && !this.activeGateBeatId) return;
    const beatId = this.activeGateBeatId;
    if (beatId) {
      this.unlockedGates.add(beatId);
      if (skipped) {
        this._gateAutoDemoBeatId = beatId;
      }
    }
    this.gateLocked = false;
    this.activeGateBeatId = null;
    this.paused = false;
    this._renderCurrentFrame();
    this.hud.sync(this.getState());
  }

  findBeatAt(t) {
    const beats = this.timeline.beats;
    if (!beats.length) return null;
    for (let i = 0; i < beats.length; i++) {
      const b = beats[i];
      if (t >= b.t0 && (t < b.t1 || i === beats.length - 1)) {
        return b;
      }
    }
    return beats[beats.length - 1];
  }

  _buildSceneCtx(beat) {
    const isGateAutoDemo =
      this.isExportMode || (beat && this._gateAutoDemoBeatId === beat.id);
    return {
      mode: isGateAutoDemo ? 'export' : this.mode,
      isExportMode: this.isExportMode,
      hasActiveGate: Boolean(beat && beat.gate),
      gateLocked: this.gateLocked && this.activeGateBeatId === beat?.id,
      gateUnlocked: Boolean(beat && this.unlockedGates.has(beat.id)),
      beat,
      lang: this.lang,
      timeline: this.timeline,
      setAnchors: (anchors) => this.annotations.setAnchors(anchors),
    };
  }

  _mountSceneIfNeeded(beat) {
    if (!beat) return;
    if (this._activeSceneId === beat.sceneId) return;

    if (this._activeScene) {
      try {
        this._activeScene.unmount?.();
      } catch (err) {
        console.error('Scene unmount error:', err);
      }
    }
    this.annotations.clear();
    this.stageEl.innerHTML = '';
    this.stageEl.style.background = '';

    const nextScene = this.sceneMap.get(beat.sceneId) || null;
    this._activeSceneId = beat.sceneId;
    this._activeScene = nextScene;

    if (nextScene && typeof nextScene.mount === 'function') {
      nextScene.mount(this.stageEl, this._buildSceneCtx(beat));
    }
  }

  _renderCurrentFrame() {
    const beat = this.findBeatAt(this.t);
    if (!beat) return;

    // Clear auto-demo flag once playhead leaves that beat
    if (this._gateAutoDemoBeatId && beat.id !== this._gateAutoDemoBeatId) {
      this._gateAutoDemoBeatId = null;
    }

    this._mountSceneIfNeeded(beat);

    const dur = Math.max(0.0001, beat.t1 - beat.t0);
    const localP = clamp((this.t - beat.t0) / dur, 0, 1);
    const ctx = this._buildSceneCtx(beat);

    if (this._activeScene && typeof this._activeScene.update === 'function') {
      this._activeScene.update(localP, this.t, ctx);
    }

    this.hud.sync(this.getState(beat, localP));
  }

  /**
   * Synchronous deterministic seek. Awaits document.fonts.ready + next microtask before resolving.
   */
  async seek(t, { fromUserScrub = false } = {}) {
    const nextT = clamp(Number(t) || 0, 0, this.timeline.totalDuration);

    // If user explicitly scrubs away from a locked gate, release gate lock cleanly
    if (this.gateLocked && fromUserScrub) {
      this.gateLocked = false;
      this.activeGateBeatId = null;
    }

    this.t = nextT;
    this._renderCurrentFrame();

    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
    await Promise.resolve();
    return this.getState();
  }

  play() {
    if (this.isExportMode || this.gateLocked) return;
    if (this.t >= this.timeline.totalDuration - 0.01) {
      this.t = 0;
    }
    this.paused = false;
    this.hud.sync(this.getState());
  }

  pause() {
    if (this.isExportMode) return;
    this.paused = true;
    this.hud.sync(this.getState());
  }

  togglePlay() {
    if (this.paused) this.play();
    else this.pause();
  }

  prevBeat() {
    const beats = this.timeline.beats;
    let idx = beats.findIndex((b) => this.t >= b.t0 && this.t < b.t1);
    if (idx < 0) idx = beats.length - 1;
    const targetIdx = this.t - beats[idx].t0 > 0.8 ? idx : Math.max(0, idx - 1);
    this.seek(beats[targetIdx].t0 + 0.01, { fromUserScrub: true });
  }

  nextBeat() {
    const beats = this.timeline.beats;
    let idx = beats.findIndex((b) => this.t >= b.t0 && this.t < b.t1);
    if (idx < 0) idx = beats.length - 1;
    const targetIdx = Math.min(beats.length - 1, idx + 1);
    this.seek(beats[targetIdx].t0 + 0.01, { fromUserScrub: true });
  }

  setLang(lang) {
    this.lang = lang === 'en' ? 'en' : 'zh';
    this._renderCurrentFrame();
  }

  setPlaybackRate(rate) {
    this.playbackRate = Number(rate) || 1.0;
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  getState(cachedBeat, cachedLocalP) {
    const beat = cachedBeat || this.findBeatAt(this.t);
    const localP =
      cachedLocalP !== undefined
        ? cachedLocalP
        : beat
          ? clamp((this.t - beat.t0) / Math.max(0.0001, beat.t1 - beat.t0), 0, 1)
          : 0;
    return {
      t: this.t,
      totalDuration: this.timeline.totalDuration,
      beat,
      beatId: beat ? beat.id : null,
      sceneId: beat ? beat.sceneId : null,
      localP,
      mode: this.mode,
      paused: this.paused,
      gateLocked: this.gateLocked,
      lang: this.lang,
      fps: this.timeline.fps || 60,
    };
  }

  dispose() {
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._disposers.forEach((fn) => fn());
    this._disposers = [];
    if (this._activeScene) {
      this._activeScene.unmount?.();
      this._activeScene = null;
    }
    this.annotations.dispose();
    this.hud.dispose();
    this.exportBridge.dispose();
  }
}
