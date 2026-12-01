export const TAU = Math.PI * 2;

export const clamp01 = (v, min = 0, max = 1) => Math.min(max, Math.max(min, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const timeProgress = (t, start, end) => clamp01((t - start) / (end - start));

export const timeEnvelope = (t, inStart, inEnd, outStart, outEnd) =>
  Math.min(timeProgress(t, inStart, inEnd), 1 - timeProgress(t, outStart, outEnd));

export const easings = {
  inOut2: (e) => (e < 0.5 ? 2 * e * e : 1 - (-2 * e + 2) ** 2 / 2),
  inOut3: (e) => (e < 0.5 ? 4 * e * e * e : 1 - (-2 * e + 2) ** 3 / 2),
  inOut5: (e) => (e < 0.5 ? 16 * e ** 5 : 1 - (-2 * e + 2) ** 5 / 2),
  in2: (e) => e * e,
  out2: (e) => 1 - (1 - e) * (1 - e),
  out3: (e) => 1 - (1 - e) ** 3,
  out5: (e) => 1 - (1 - e) ** 5,
  in3: (e) => e * e * e,
  outExpo: (e) => (e >= 1 ? 1 : 1 - 2 ** (-10 * e)),
  smooth: (e) => e * e * (3 - 2 * e),
};

export function createSceneRandom(seed = 1) {
  let s = seed >>> 0;
  const rng = () => {
    s = (s + 1831565813) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rng.range = (a, b) => a + (b - a) * rng();
  rng.pick = (arr) => arr[(rng() * arr.length) | 0];
  rng.gauss = () => {
    let u = 0;
    let v = 0;
    while (!u) u = rng();
    while (!v) v = rng();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v);
  };
  return rng;
}

export function createStyleWriter() {
  const cache = new WeakMap();
  return (el, prop, val) => {
    if (!el) return;
    let map = cache.get(el);
    if (!map) {
      map = {};
      cache.set(el, map);
    }
    const str = String(val);
    if (map[prop] !== str) {
      map[prop] = str;
      el.style[prop] = str;
    }
  };
}

export function createCubicSpline(xs, ys) {
  const n = xs.length - 1;
  const h = [];
  const a = [];
  const b = [];
  const c = [];
  const d = [];
  for (let i = 0; i < n; i++) h.push(xs[i + 1] - xs[i]);
  const slope = (i) => (ys[i + 1] - ys[i]) / h[i];
  for (let i = 0; i <= n; i++) {
    a.push(i ? h[i - 1] : 0);
    c.push(i < n ? h[i] : 0);
    b.push(i === 0 ? 2 * h[0] : i === n ? 2 * h[n - 1] : 2 * (h[i - 1] + h[i]));
    d.push(
      i === 0
        ? 6 * slope(0)
        : i === n
          ? -6 * slope(n - 1)
          : 6 * (slope(i) - slope(i - 1)),
    );
  }
  for (let i = 1; i <= n; i++) {
    const f = a[i] / b[i - 1];
    b[i] -= f * c[i - 1];
    d[i] -= f * d[i - 1];
  }
  const m = Array(n + 1);
  m[n] = d[n] / b[n];
  for (let i = n - 1; i >= 0; i--) m[i] = (d[i] - c[i] * m[i + 1]) / b[i];
  return (x) => {
    let i = 0;
    while (i < n - 1 && x > xs[i + 1]) i++;
    const hi = h[i];
    const s = xs[i + 1] - x;
    const t = x - xs[i];
    return (
      (m[i] * s ** 3 + m[i + 1] * t ** 3) / (6 * hi) +
      (ys[i] / hi - (m[i] * hi) / 6) * s +
      (ys[i + 1] / hi - (m[i + 1] * hi) / 6) * t
    );
  };
}

export function sampleClampedHermiteTrack(xs, ys, x) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0];
  if (x >= xs[n - 1]) return ys[n - 1];
  let i = 0;
  while (x > xs[i + 1]) i++;
  const slope = (k) => (ys[k + 1] - ys[k]) / (xs[k + 1] - xs[k]);
  const tangent = (k) => {
    if (k === 0 || k === n - 1) return 0;
    const s0 = slope(k - 1);
    const s1 = slope(k);
    if (s0 * s1 <= 0) return 0;
    const avg = (s0 + s1) / 2;
    return Math.sign(avg) * Math.min(Math.abs(avg), 3 * Math.abs(s0), 3 * Math.abs(s1));
  };
  const h = xs[i + 1] - xs[i];
  const u = (x - xs[i]) / h;
  const h00 = 2 * u ** 3 - 3 * u ** 2 + 1;
  const h10 = u ** 3 - 2 * u ** 2 + u;
  const h01 = -2 * u ** 3 + 3 * u ** 2;
  const h11 = u ** 3 - u ** 2;
  return h00 * ys[i] + h10 * h * tangent(i) + h01 * ys[i + 1] + h11 * h * tangent(i + 1);
}
