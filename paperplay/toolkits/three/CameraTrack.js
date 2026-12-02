/**
 * PaperPlay CameraTrack — Unified deterministic camera spline toolkit.
 * Extracted from GETok (CameraTrack with Catmull-Rom, Dolly Zoom, Whip-Pan, Hold, Impact Shake)
 * and rex-omni (Cubic Hermite evalCameraTrack, evalWhipPan, evalImpactShake).
 */
import {
  clamp,
  lerp,
  smootherstep,
  easeOutQuart,
  easeInOutExpo,
  timeProgress,
} from './math.js';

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

    if (k1.dollyZoom) {
      const d0 =
        Math.hypot(k0.pos[0] - k0.lookAt[0], k0.pos[1] - k0.lookAt[1], k0.pos[2] - k0.lookAt[2]) ||
        1e-4;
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
      sx +=
        amp * (Math.sin(dt * freq * 6.28318 + 0.7) * 0.65 + Math.sin(dt * freq * 11.3 + 2.1) * 0.35);
      sy +=
        amp * (Math.cos(dt * freq * 5.81 + 1.3) * 0.65 + Math.sin(dt * freq * 13.7 + 0.4) * 0.35);
      if (s.rollKick) sRoll += env * s.rollKick * Math.sin(dt * freq * 4.2 + 0.4);
    }
    outMeta.shakeX = sx;
    outMeta.shakeY = sy;
    outMeta.roll = (outMeta.roll || 0) + sRoll;
  }
}

/* Cubic Hermite evaluator (rex-omni style) */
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

export function evalWhipPan(t, whipTimes = []) {
  let peak = 0;
  for (let i = 0; i < whipTimes.length; i++) {
    const d = Math.abs(t - whipTimes[i]);
    if (d < 0.65) peak = Math.max(peak, Math.exp(-d * d * 12.0));
  }
  return peak;
}

export function evalImpactShake(t, impacts = []) {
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
