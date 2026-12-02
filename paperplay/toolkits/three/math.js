/**
 * PaperPlay Deterministic Math & Pacing Curves Toolkit
 * Zero Math.random(), zero wall-clock dependencies.
 */

export function clamp(x, min = 0, max = 1) {
  return x < min ? min : x > max ? max : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-8) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const denom = edge1 - edge0;
  if (Math.abs(denom) < 1e-8) return x >= edge1 ? 1 : 0;
  const t = clamp((x - edge0) / denom, 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutCubic(t) {
  const x = clamp(t, 0, 1);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuart(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u * u;
}

export function easeOutExpo(t) {
  const u = clamp(t, 0, 1);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

export function easeInOutExpo(t) {
  const u = clamp(t, 0, 1);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u < 0.5
    ? Math.pow(2, 20 * u - 10) * 0.5
    : (2 - Math.pow(2, -20 * u + 10)) * 0.5;
}

export function timeProgress(t, start, end) {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

export function timeEnvelope(t, inStart, inEnd, outStart, outEnd) {
  if (t <= inStart || t >= outEnd) return 0;
  if (t < inEnd) return smoothstep(inStart, inEnd, t);
  if (t > outStart) return 1 - smoothstep(outStart, outEnd, t);
  return 1;
}

export function snapHold(t, t0, t1, snapIn = 0.18, snapOut = 0.12) {
  if (t <= t0 || t >= t1) return 0;
  const p = timeProgress(t, t0, t1);
  const sIn = clamp(snapIn, 0, 0.49);
  const sOut = clamp(snapOut, 0, 0.49);
  if (sIn > 0 && p < sIn) return easeOutQuart(p / sIn);
  if (sOut > 0 && p > 1 - sOut) return 1 - easeOutQuart((p - (1 - sOut)) / sOut);
  return 1;
}

export function mulberry32(seed = 1337) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const seededRandom = mulberry32;
