/**
 * Deterministic animation math, envelopes, Cubic Hermite camera spline (with Dutch Tilt roll),
 * Whip-Pan energy envelope, and deterministic local-axis Impact Shake.
 */

export function clamp(v, min = 0, max = 1) {
  return v < min ? min : v > max ? max : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t) {
  const u = 1 - clamp(t);
  return 1 - u * u * u;
}

export function easeInOutCubic(t) {
  const x = clamp(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function timeProgress(t, start, end) {
  if (end <= start) return t >= end ? 1 : 0;
  return clamp((t - start) / (end - start), 0, 1);
}

export function timeEnvelope(t, inStart, inEnd, outStart, outEnd) {
  if (t <= inStart || t >= outEnd) return 0;
  return smoothstep(inStart, inEnd, t) * (1 - smoothstep(outStart, outEnd, t));
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hermiteScalar(p0, p1, m0, m1, u) {
  const u2 = u * u;
  const u3 = u2 * u;
  return (
    (2 * u3 - 3 * u2 + 1) * p0 +
    (u3 - 2 * u2 + u) * m0 +
    (-2 * u3 + 3 * u2) * p1 +
    (u3 - u2) * m1
  );
}

function limitedSlope(kPrev, kCurr, kNext, getter) {
  if (!kPrev || !kNext) return 0;
  const dt0 = Math.max(0.001, kCurr.t - kPrev.t);
  const dt1 = Math.max(0.001, kNext.t - kCurr.t);
  const s0 = (getter(kCurr) - getter(kPrev)) / dt0;
  const s1 = (getter(kNext) - getter(kCurr)) / dt1;
  if (s0 * s1 <= 0) return 0;
  return (2 * s0 * s1) / (s0 + s1);
}

/**
 * Evaluate Cubic Hermite camera track with pos, target, fov (for Dolly Zoom), and roll (Dutch Tilt).
 * Supports Emphasis Hold via repeated/flat keyframes.
 */
export function evalCameraTrack(keyframes, t) {
  if (t <= keyframes[0].t) {
    const k = keyframes[0];
    return { pos: [...k.pos], target: [...k.target], fov: k.fov, roll: k.roll || 0 };
  }
  const last = keyframes[keyframes.length - 1];
  if (t >= last.t) {
    return { pos: [...last.pos], target: [...last.target], fov: last.fov, roll: last.roll || 0 };
  }

  let i = 0;
  while (i < keyframes.length - 2 && t > keyframes[i + 1].t) i++;
  const k0 = keyframes[i];
  const k1 = keyframes[i + 1];
  const kPrev = i > 0 ? keyframes[i - 1] : null;
  const kNext = i + 2 < keyframes.length ? keyframes[i + 2] : null;
  const dt = Math.max(0.0001, k1.t - k0.t);
  const u = clamp((t - k0.t) / dt, 0, 1);

  const interp = (getter) => {
    const m0 = limitedSlope(kPrev, k0, k1, getter) * dt;
    const m1 = limitedSlope(k0, k1, kNext, getter) * dt;
    return hermiteScalar(getter(k0), getter(k1), m0, m1, u);
  };

  return {
    pos: [interp((k) => k.pos[0]), interp((k) => k.pos[1]), interp((k) => k.pos[2])],
    target: [interp((k) => k.target[0]), interp((k) => k.target[1]), interp((k) => k.target[2])],
    fov: interp((k) => k.fov),
    roll: interp((k) => k.roll || 0),
  };
}

/**
 * Deterministic Whip-Pan energy burst at major chapter transitions (drives CA + Bloom kick).
 */
export function evalWhipPan(t, whipTimes) {
  let peak = 0;
  for (let i = 0; i < whipTimes.length; i++) {
    const d = Math.abs(t - whipTimes[i]);
    if (d < 0.65) {
      peak = Math.max(peak, Math.exp(-d * d * 12.0));
    }
  }
  return peak;
}

/**
 * Deterministic local-axis Impact Shake at collision/purge/collapse timestamps.
 */
export function evalImpactShake(t, impacts) {
  let sx = 0;
  let sy = 0;
  for (let i = 0; i < impacts.length; i++) {
    const imp = impacts[i];
    const dt = t - imp.t;
    if (dt >= 0 && dt < 0.75) {
      const decay = Math.exp(-dt * 7.5) * imp.amp;
      sx += Math.sin(dt * 68.0 + i * 2.1) * decay;
      sy += Math.cos(dt * 54.0 + i * 1.3) * decay * 0.75;
    }
  }
  return { sx, sy };
}
