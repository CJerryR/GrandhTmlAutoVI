/**
 * Cinema-grade math, pacing curves & Three.js CameraTrack engine
 * Supports Whip-Pan (with motion CA blur), Hold (zero-overshoot breathing),
 * Dutch Tilt (roll), Hitchcock Dolly Zoom, and deterministic Impact Shakes.
 */

export function clamp(x, a = 0, b = 1) {
  return x < a ? a : x > b ? b : x;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * (3 - 2 * t);
}

export function smootherstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0 || 1e-6), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutCubic(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u;
}

export function easeInOutCubic(t) {
  const u = clamp(t, 0, 1);
  return u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
}

export function easeOutExpo(t) {
  const u = clamp(t, 0, 1);
  return u >= 1 ? 1 : 1 - Math.pow(2, -10 * u);
}

export function easeOutQuart(t) {
  const u = 1 - clamp(t, 0, 1);
  return 1 - u * u * u * u;
}

export function easeInOutExpo(t) {
  const u = clamp(t, 0, 1);
  if (u <= 0) return 0;
  if (u >= 1) return 1;
  return u < 0.5
    ? Math.pow(2, 20 * u - 10) * 0.5
    : (2 - Math.pow(2, -20 * u + 10)) * 0.5;
}

export function timeProgress(t, t0, t1) {
  if (t1 <= t0) return t >= t1 ? 1 : 0;
  return clamp((t - t0) / (t1 - t0), 0, 1);
}

/** Smooth fade-in [in0, in1], hold [in1, out0], fade-out [out0, out1] */
export function timeEnvelope(t, in0, in1, out0, out1) {
  if (t <= in0 || t >= out1) return 0;
  if (t < in1) return smoothstep(in0, in1, t);
  if (t > out0) return 1 - smoothstep(out0, out1, t);
  return 1;
}

/** Snap-in -> Emphasized Hold -> Snap-out pacing curve */
export function snapHold(t, t0, t1, snapIn = 0.18, snapOut = 0.12) {
  if (t <= t0 || t >= t1) return 0;
  const p = timeProgress(t, t0, t1);
  const sIn = clamp(snapIn, 0, 0.49);
  const sOut = clamp(snapOut, 0, 0.49);
  if (sIn > 0 && p < sIn) return easeOutQuart(p / sIn);
  if (sOut > 0 && p > 1 - sOut) return 1 - easeOutQuart((p - (1 - sOut)) / sOut);
  return 1;
}

export function seededRandom(seed = 1337) {
  let s = seed >>> 0;
  return function next() {
    s = (s + 0x6d2b79f5) >>> 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const DEG2RAD = Math.PI / 180;

function writeVec3(out, x, y, z) {
  if (!out) return;
  if (typeof out.set === 'function') out.set(x, y, z);
  else {
    out[0] = x;
    out[1] = y;
    out[2] = z;
  }
}

function catmullRom1D(p0, p1, p2, p3, u, tension = 0.35) {
  const u2 = u * u;
  const u3 = u2 * u;
  const m1 = (p2 - p0) * tension;
  const m2 = (p3 - p1) * tension;
  return (
    (2 * u3 - 3 * u2 + 1) * p1 +
    (u3 - 2 * u2 + u) * m1 +
    (-2 * u3 + 3 * u2) * p2 +
    (u3 - u2) * m2
  );
}

export class CameraTrack {
  constructor(keyframes = [], impactShakes = []) {
    this.keyframes = [...keyframes].sort((a, b) => a.t - b.t);
    this.impactShakes = [...impactShakes].sort((a, b) => a.t - b.t);
  }

  sample(t, outPos, outLook, outMeta = {}) {
    const kfs = this.keyframes;
    if (!kfs.length) {
      writeVec3(outPos, 0, 4, 12);
      writeVec3(outLook, 0, 0, 0);
      outMeta.fov = 42;
      outMeta.roll = 0;
      outMeta.whipBlur = 0;
      outMeta.shakeX = 0;
      outMeta.shakeY = 0;
      return outMeta;
    }

    if (t <= kfs[0].t) {
      const k = kfs[0];
      writeVec3(outPos, k.pos[0], k.pos[1], k.pos[2]);
      writeVec3(outLook, k.lookAt[0], k.lookAt[1], k.lookAt[2]);
      outMeta.fov = k.fov ?? 42;
      outMeta.roll = k.roll ?? 0;
      outMeta.whipBlur = 0;
      this._sampleShakes(t, outMeta);
      return outMeta;
    }

    const lastIdx = kfs.length - 1;
    if (t >= kfs[lastIdx].t) {
      const k = kfs[lastIdx];
      writeVec3(outPos, k.pos[0], k.pos[1], k.pos[2]);
      writeVec3(outLook, k.lookAt[0], k.lookAt[1], k.lookAt[2]);
      outMeta.fov = k.fov ?? 42;
      outMeta.roll = k.roll ?? 0;
      outMeta.whipBlur = 0;
      this._sampleShakes(t, outMeta);
      return outMeta;
    }

    let lo = 0;
    let hi = lastIdx - 1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (t < kfs[mid].t) hi = mid - 1;
      else if (t >= kfs[mid + 1].t) lo = mid + 1;
      else {
        lo = mid;
        break;
      }
    }

    const i = clamp(lo, 0, lastIdx - 1);
    const k0 = kfs[i];
    const k1 = kfs[i + 1];
    const rawU = timeProgress(t, k0.t, k1.t);
    const mode = k1.ease || 'smooth';

    let e;
    let whipBlur = 0;
    if (mode === 'whip') {
      e = easeInOutExpo(rawU);
      const bell = 4 * rawU * (1 - rawU);
      whipBlur = bell * bell * bell;
    } else if (mode === 'hold') {
      e = lerp(rawU, easeOutQuart(rawU), 0.45);
    } else {
      e = smootherstep(0, 1, rawU);
    }

    const canSpline =
      mode === 'smooth' &&
      !k1.dollyZoom &&
      (k0.ease || 'smooth') === 'smooth' &&
      (i + 2 <= lastIdx ? (kfs[i + 2].ease || 'smooth') === 'smooth' : true);

    let px, py, pz, lx, ly, lz;
    if (canSpline) {
      const km1 = kfs[Math.max(0, i - 1)];
      const kp2 = kfs[Math.min(lastIdx, i + 2)];
      px = catmullRom1D(km1.pos[0], k0.pos[0], k1.pos[0], kp2.pos[0], e, 0.35);
      py = catmullRom1D(km1.pos[1], k0.pos[1], k1.pos[1], kp2.pos[1], e, 0.35);
      pz = catmullRom1D(km1.pos[2], k0.pos[2], k1.pos[2], kp2.pos[2], e, 0.35);
      lx = catmullRom1D(km1.lookAt[0], k0.lookAt[0], k1.lookAt[0], kp2.lookAt[0], e, 0.3);
      ly = catmullRom1D(km1.lookAt[1], k0.lookAt[1], k1.lookAt[1], kp2.lookAt[1], e, 0.3);
      lz = catmullRom1D(km1.lookAt[2], k0.lookAt[2], k1.lookAt[2], kp2.lookAt[2], e, 0.3);
    } else {
      px = lerp(k0.pos[0], k1.pos[0], e);
      py = lerp(k0.pos[1], k1.pos[1], e);
      pz = lerp(k0.pos[2], k1.pos[2], e);
      lx = lerp(k0.lookAt[0], k1.lookAt[0], e);
      ly = lerp(k0.lookAt[1], k1.lookAt[1], e);
      lz = lerp(k0.lookAt[2], k1.lookAt[2], e);
    }

    const fov0 = k0.fov ?? 42;
    const fov1 = k1.fov ?? 42;
    const fov = lerp(fov0, fov1, e);
    const roll = lerp(k0.roll ?? 0, k1.roll ?? 0, e);

    // True Hitchcock Dolly Zoom: keep d(u) * tan(fov(u)/2) constant
    if (k1.dollyZoom) {
      const d0 = Math.hypot(k0.pos[0] - k0.lookAt[0], k0.pos[1] - k0.lookAt[1], k0.pos[2] - k0.lookAt[2]) || 1e-4;
      const tan0 = Math.tan(fov0 * 0.5 * DEG2RAD);
      const tanNow = Math.tan(fov * 0.5 * DEG2RAD);
      const targetDist = d0 * (tan0 / Math.max(tanNow, 1e-4));
      const rx = px - lx;
      const ry = py - ly;
      const rz = pz - lz;
      const curDist = Math.hypot(rx, ry, rz) || 1e-4;
      const sc = targetDist / curDist;
      px = lx + rx * sc;
      py = ly + ry * sc;
      pz = lz + rz * sc;
    }

    writeVec3(outPos, px, py, pz);
    writeVec3(outLook, lx, ly, lz);
    outMeta.fov = fov;
    outMeta.roll = roll;
    outMeta.whipBlur = whipBlur;
    this._sampleShakes(t, outMeta);
    return outMeta;
  }

  _sampleShakes(t, outMeta) {
    let sx = 0;
    let sy = 0;
    let sRoll = 0;
    for (let i = 0; i < this.impactShakes.length; i++) {
      const s = this.impactShakes[i];
      if (t < s.t || t > s.t + s.duration) continue;
      const dt = t - s.t;
      const decay = s.decay ?? 7.5;
      const freq = s.freq ?? 34;
      const env = Math.exp(-decay * dt) * (1 - dt / s.duration);
      const amp = env * s.intensity;
      sx += amp * (Math.sin(dt * freq * 6.28318 + 0.7) * 0.65 + Math.sin(dt * freq * 11.3 + 2.1) * 0.35);
      sy += amp * (Math.cos(dt * freq * 5.81 + 1.3) * 0.65 + Math.sin(dt * freq * 13.7 + 0.4) * 0.35);
      if (s.rollKick) sRoll += env * s.rollKick * Math.sin(dt * freq * 4.2 + 0.4);
    }
    outMeta.shakeX = sx;
    outMeta.shakeY = sy;
    outMeta.roll = (outMeta.roll || 0) + sRoll;
  }
}
