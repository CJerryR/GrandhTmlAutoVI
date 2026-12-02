/**
 * PaperPlay Canvas 2D Toolkit — Lightweight deterministic 2D drawing & interpolation helpers.
 * Zero Three.js dependencies.
 */
import { clamp, lerp, smoothstep, easeOutCubic, easeInOutCubic, mulberry32 } from '../three/math.js';

export { clamp, lerp, smoothstep, easeOutCubic, easeInOutCubic, mulberry32 };

export function mapRange(val, inMin, inMax, outMin, outMax, clamped = false) {
  const t = (val - inMin) / (inMax - inMin || 1e-8);
  const u = clamped ? clamp(t, 0, 1) : t;
  return lerp(outMin, outMax, u);
}

export function createCanvas2D(container, { maxDpr = 2 } = {}) {
  const canvas = document.createElement('canvas');
  canvas.style.width = '100%';
  canvas.style.height = '100%';
  canvas.style.display = 'block';
  container.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  let width = container.clientWidth || window.innerWidth || 1280;
  let height = container.clientHeight || window.innerHeight || 720;
  let dpr = Math.min(window.devicePixelRatio || 1, maxDpr);

  function resize() {
    width = container.clientWidth || window.innerWidth || 1280;
    height = container.clientHeight || window.innerHeight || 720;
    dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { width, height, dpr };
  }

  resize();

  function dispose() {
    canvas.width = 1;
    canvas.height = 1;
    canvas.remove();
  }

  return {
    canvas,
    ctx,
    resize,
    dispose,
    getSize: () => ({ width, height, dpr }),
  };
}

export function drawGrid(ctx, rect, { cols = 8, rows = 5, color = 'rgba(148,163,184,0.14)', lineWidth = 1 } = {}) {
  const { x, y, w, h } = rect;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let i = 0; i <= cols; i++) {
    const gx = x + (w * i) / cols;
    ctx.moveTo(gx, y);
    ctx.lineTo(gx, y + h);
  }
  for (let j = 0; j <= rows; j++) {
    const gy = y + (h * j) / rows;
    ctx.moveTo(x, gy);
    ctx.lineTo(x + w, gy);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawCurve(ctx, points, { color = '#38bdf8', lineWidth = 2.5, progress = 1, glow = null } = {}) {
  if (!points || points.length < 2 || progress <= 0) return;
  const maxIdx = clamp(progress, 0, 1) * (points.length - 1);
  const full = Math.floor(maxIdx);
  const frac = maxIdx - full;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 12;
  }
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i <= full; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  if (frac > 0 && full + 1 < points.length) {
    const p0 = points[full];
    const p1 = points[full + 1];
    ctx.lineTo(lerp(p0.x, p1.x, frac), lerp(p0.y, p1.y, frac));
  }
  ctx.stroke();
  ctx.restore();
}

export function drawPillLabel(ctx, x, y, text, { bg = 'rgba(15,23,42,0.85)', border = 'rgba(56,189,248,0.4)', color = '#e0f2fe', font = '600 12px ui-monospace, Menlo, monospace' } = {}) {
  ctx.save();
  ctx.font = font;
  const padX = 10;
  const h = 24;
  const w = ctx.measureText(text).width + padX * 2;
  const rx = x - w / 2;
  const ry = y - h / 2;
  const r = h / 2;

  ctx.beginPath();
  ctx.roundRect(rx, ry, w, h, r);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = color;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y + 0.5);
  ctx.restore();
}
