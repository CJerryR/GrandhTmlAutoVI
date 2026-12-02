/**
 * AnnotationOverlay — Rendering-agnostic 3D->2D / 2D in-scene annotation DOM pool.
 * Zero CSS transitions on anchor positions so headless frame capture is 100% ghost-free.
 */
export class AnnotationOverlay {
  constructor(container) {
    this.container = container;
    this._pool = [];
    this._activeCount = 0;
  }

  _acquire(index) {
    while (this._pool.length <= index) {
      const el = document.createElement('div');
      el.className = 'pp-anchor';
      el.style.display = 'none';

      const dot = document.createElement('span');
      dot.className = 'pp-anchor-dot';

      const label = document.createElement('span');
      label.className = 'pp-anchor-label';

      const sub = document.createElement('span');
      sub.className = 'pp-anchor-sub';

      el.appendChild(dot);
      el.appendChild(label);
      el.appendChild(sub);
      this.container.appendChild(el);
      this._pool.push({ el, dot, label, sub });
    }
    return this._pool[index];
  }

  /**
   * Update visible anchors synchronously.
   * @param {Array<{id?:string, x:number, y:number, label:string, sublabel?:string, color?:string, opacity?:number, visible?:boolean}>} anchors
   */
  setAnchors(anchors = []) {
    if (!this.container) return;
    let used = 0;
    const w = window.innerWidth || 1280;
    const h = window.innerHeight || 720;

    for (let i = 0; i < anchors.length; i++) {
      const a = anchors[i];
      if (!a || a.visible === false || !Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
      if (a.x < -120 || a.x > w + 120 || a.y < -80 || a.y > h + 80) continue;

      const node = this._acquire(used++);
      const opacity = a.opacity === undefined ? 1 : Math.max(0, Math.min(1, a.opacity));
      if (opacity <= 0.01) {
        used--;
        continue;
      }

      node.el.style.display = 'flex';
      node.el.style.opacity = String(opacity);
      node.el.style.transform = `translate3d(${a.x.toFixed(1)}px, ${a.y.toFixed(1)}px, 0) translate(-50%, -50%)`;

      if (a.color) {
        node.dot.style.background = a.color;
        node.dot.style.color = a.color;
      } else {
        node.dot.style.background = '';
        node.dot.style.color = '';
      }

      node.label.textContent = a.label ?? '';
      if (a.sublabel) {
        node.sub.textContent = a.sublabel;
        node.sub.style.display = 'inline';
      } else {
        node.sub.textContent = '';
        node.sub.style.display = 'none';
      }
    }

    for (let i = used; i < this._activeCount; i++) {
      this._pool[i].el.style.display = 'none';
    }
    this._activeCount = used;
  }

  clear() {
    for (let i = 0; i < this._activeCount; i++) {
      this._pool[i].el.style.display = 'none';
    }
    this._activeCount = 0;
  }

  dispose() {
    this.clear();
    if (this.container) this.container.innerHTML = '';
    this._pool = [];
  }
}
