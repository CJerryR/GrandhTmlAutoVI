/**
 * DualVisionHostScene — Hosts the full original DUALVISION WebGL/GLSL engine
 * inside PaperPlay's unified Liquid Glass shell, hiding legacy chrome and
 * driving frames deterministically via window.__DUALVISION_DEBUG__.setT(globalT).
 */
export default {
  id: 'dualvision_stage',

  mount(container, ctx) {
    this._ready = false;
    this._pendingT = 0;
    this._pendingLang = ctx.lang || 'zh';
    this._lastLang = null;

    const iframe = document.createElement('iframe');
    iframe.src = '../dualvision/index.html';
    iframe.title = 'DUALVISION WebGL Stage';
    iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:none;pointer-events:none;background:#06080d;';

    iframe.addEventListener('load', () => {
      try {
        const doc = iframe.contentDocument;
        const win = iframe.contentWindow;
        if (doc) {
          const style = doc.createElement('style');
          style.textContent = `
            .scrubber-hit, .topbar, .telemetry-bar, .chapter-rail,
            .subtitle-bar, .hud-status, .entry-gate, .quiz-modal {
              display: none !important;
            }
            html, body { overflow: hidden !important; }
          `;
          doc.head.appendChild(style);
        }
        if (win && win.__DUALVISION_DEBUG__) {
          this._ready = true;
          this._apply(this._pendingT, this._pendingLang);
        }
      } catch (err) {
        console.warn('DualVisionHostScene bridge warning:', err);
      }
    });

    container.appendChild(iframe);
    this._iframe = iframe;
  },

  _apply(t, lang) {
    const win = this._iframe?.contentWindow;
    const api = win?.__DUALVISION_DEBUG__;
    if (!api) return;
    const loc = lang === 'en' ? 'en' : 'zh-CN';
    if (this._lastLang !== loc) {
      this._lastLang = loc;
      api.setLocale?.(loc);
      api.setCC?.(false);
    }
    api.setT(t);
  },

  update(_localP, globalT, ctx) {
    this._pendingT = globalT;
    this._pendingLang = ctx.lang || 'zh';
    if (this._ready) {
      this._apply(globalT, this._pendingLang);
    }
    ctx.setAnchors([]);
  },

  unmount() {
    if (this._iframe) {
      this._iframe.src = 'about:blank';
      this._iframe.remove();
      this._iframe = null;
    }
    this._ready = false;
  },
};
