/**
 * ExportBridge — Unified window.__PLAYER__ API, CSS transition kill-switch for ?export=1,
 * and structured TVG (Temporal Video Grounding) JSON metadata exporter.
 */
export class ExportBridge {
  constructor(player) {
    this.player = player;
    this._styleEl = null;
    if (player.isExportMode) {
      this._injectExportNoAnimCSS();
    }
    this._attachGlobal();
  }

  _injectExportNoAnimCSS() {
    if (document.getElementById('paperplay-export-no-anim')) return;
    const style = document.createElement('style');
    style.id = 'paperplay-export-no-anim';
    style.textContent = `* { transition: none !important; animation: none !important; }`;
    document.head.appendChild(style);
    this._styleEl = style;
    document.body.classList.add('pp-export-mode');
  }

  /**
   * Build schema-compliant TVG (Temporal Video Grounding) annotation JSON.
   */
  exportMetadata() {
    const tl = this.player.timeline;
    const allKeyframes = [];
    const gates = [];

    const annotations = tl.beats.map((b) => {
      const kfs = Array.isArray(b.keyframes) ? [...b.keyframes] : [];
      kfs.forEach((kf) => {
        allKeyframes.push({ t: Number(kf), beatId: b.id, sceneId: b.sceneId });
      });
      if (b.gate) {
        gates.push({
          beatId: b.id,
          sceneId: b.sceneId,
          t0: b.t0,
          t1: b.t1,
          type: b.gate.type,
          prompt: b.gate.prompt,
          autoDemoDuration: b.gate.autoDemoDuration ?? Number((b.t1 - b.t0).toFixed(3)),
        });
      }
      return {
        beatId: b.id,
        title: b.title || b.id,
        chapter: b.chapter || '',
        t0: b.t0,
        t1: b.t1,
        duration: Number((b.t1 - b.t0).toFixed(4)),
        sceneId: b.sceneId,
        pacing: b.pacing || 'BUILD',
        telemetry: b.telemetry || null,
        caption: b.caption || { zh: '', en: '' },
        visualAction: b.visualAction || '',
        keyframes: kfs,
        gate: b.gate || null,
      };
    });

    return {
      schemaVersion: 'paperplay.tvg.v1',
      paperId: tl.paperId || 'untitled-paper',
      title: tl.title || { zh: tl.paperId || 'PaperPlay', en: tl.paperId || 'PaperPlay' },
      arxivId: tl.arxivId || null,
      totalDuration: tl.totalDuration,
      fps: tl.fps || 60,
      beatCount: annotations.length,
      keyframeCount: allKeyframes.length,
      gateCount: gates.length,
      keyframes: allKeyframes,
      gates,
      annotations,
    };
  }

  downloadMetadata() {
    const data = this.exportMetadata();
    const json = JSON.stringify(data, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${data.paperId}_tvg_annotations.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return data;
  }

  _attachGlobal() {
    const p = this.player;
    window.__PLAYER__ = {
      version: '1.0.0',
      get mode() {
        return p.mode;
      },
      get totalDuration() {
        return p.timeline.totalDuration;
      },
      get fps() {
        return p.timeline.fps || 60;
      },
      seek: (t) => p.seek(t),
      play: () => p.play(),
      pause: () => p.pause(),
      setLang: (lang) => p.setLang(lang),
      unlockGate: (opts) => p.unlockGate(opts),
      getState: () => p.getState(),
      exportMetadata: () => this.exportMetadata(),
      downloadMetadata: () => this.downloadMetadata(),
      ready: p.ready,
    };
  }

  dispose() {
    if (this._styleEl) {
      this._styleEl.remove();
      this._styleEl = null;
    }
  }
}
