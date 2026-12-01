/**
 * MotionHarness-Grade 3-Layer Cinema Procedural Web Audio Engine (160.0s timeline)
 * Layer 1: Continuous 6-voice gliding chord pad + sub-bass + stereo filtered air bed (16 chord keyframes)
 * Layer 2: Velocity- & progress-reactive 5-voice consonant pentatonic generative melody
 * Layer 3: Composite foley clusters routed through 2.8s Stereo Convolver Reverb + 3-Tap Delay + Compressor + Tanh
 */

const midiToHz = (m) => 440 * Math.pow(2, (m - 69) / 12);
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

const PENTA_PITCH_CLASSES = [2, 4, 7, 9, 0];
const MELODY_UP = [0, 2, 4, 1, 3, 2, 5, 3];
const MELODY_DN = [3, 5, 2, 3, 1, 4, 2, 0];

function deriveConsonantScale(chordMidi) {
  const pcs = new Set(chordMidi.map((n) => ((n % 12) + 12) % 12));
  const clashes = (pc) => !pcs.has(pc) && (pcs.has((pc + 1) % 12) || pcs.has((pc + 11) % 12));
  let pool = PENTA_PITCH_CLASSES.filter((pc) => !clashes(pc));
  if (pool.length < 3) pool = [...pcs];
  const base = pool.map((pc) => 67 + ((((pc - 67) % 12) + 12) % 12)).sort((a, b) => a - b);
  const scale = [...base, ...base.map((n) => n + 12)].slice(0, 6);
  let root = Math.min(...chordMidi);
  while (root < 41) root += 12;
  while (root > 52) root -= 12;
  return { scale, root };
}

function createStereoReverbIR(ctx, seconds = 2.8) {
  const len = Math.ceil(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = (2654435769 ^ (ch * 73244475) ^ 146009) >>> 0;
    let lp = 0;
    let hp = 0;
    let energy = 0;
    for (let i = 0; i < len; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const white = ((seed >>> 0) / 4294967295) * 2 - 1;
      lp += 0.22 * (white - lp);
      hp += 0.002 * (lp - hp);
      const u = i / ctx.sampleRate;
      const env = Math.min(1, u / 0.07) * Math.exp(-u / 0.68) * Math.min(1, (seconds - u) / 0.15);
      data[i] = (lp - hp) * env;
      energy += data[i] * data[i];
    }
    const norm = 1.05 / Math.sqrt(energy || 1);
    for (let i = 0; i < len; i++) data[i] *= norm;
  }
  return buf;
}

function createAirNoiseBuffer(ctx, seconds = 4.0) {
  const len = Math.ceil(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let seed = (192837465 ^ (ch * 99173)) >>> 0;
    let lp = 0;
    for (let i = 0; i < len; i++) {
      seed ^= seed << 13;
      seed ^= seed >>> 17;
      seed ^= seed << 5;
      const w = ((seed >>> 0) / 4294967295) * 2 - 1;
      lp += 0.16 * (w - lp);
      data[i] = lp;
    }
  }
  return buf;
}

const CHORD_KEYFRAMES = [
  { at: 0.0, notes: [38, 45, 53, 57, 60, 64], cutoff: 950, pad: 0.34, sub: 0.14, air: 0.22, airFreq: 1400 },
  { at: 7.5, notes: [34, 41, 50, 57, 60, 62], cutoff: 1150, pad: 0.42, sub: 0.26, air: 0.28, airFreq: 2100 },
  { at: 13.5, notes: [31, 43, 50, 53, 57, 60], cutoff: 1450, pad: 0.45, sub: 0.22, air: 0.24, airFreq: 2400 },
  { at: 21.5, notes: [38, 50, 53, 55, 60, 64], cutoff: 1800, pad: 0.50, sub: 0.32, air: 0.28, airFreq: 2800 },
  { at: 29.5, notes: [36, 43, 50, 55, 57, 64], cutoff: 1950, pad: 0.48, sub: 0.28, air: 0.26, airFreq: 3100 },
  { at: 38.0, notes: [39, 46, 51, 55, 57, 62], cutoff: 1850, pad: 0.46, sub: 0.28, air: 0.25, airFreq: 2500 },
  { at: 55.0, notes: [34, 41, 50, 53, 57, 60], cutoff: 1350, pad: 0.54, sub: 0.42, air: 0.30, airFreq: 1800 },
  { at: 65.5, notes: [31, 38, 50, 53, 57, 62], cutoff: 2150, pad: 0.56, sub: 0.45, air: 0.34, airFreq: 2900 },
  { at: 74.0, notes: [33, 40, 50, 55, 58, 64], cutoff: 1600, pad: 0.62, sub: 0.55, air: 0.38, airFreq: 1700 },
  { at: 78.0, notes: [38, 50, 54, 57, 62, 64], cutoff: 2900, pad: 0.60, sub: 0.48, air: 0.30, airFreq: 3600 },
  { at: 85.0, notes: [36, 48, 52, 55, 60, 64], cutoff: 2200, pad: 0.48, sub: 0.30, air: 0.24, airFreq: 3000 },
  { at: 96.0, notes: [33, 40, 50, 55, 59, 64], cutoff: 1800, pad: 0.54, sub: 0.38, air: 0.28, airFreq: 2400 },
  { at: 113.0, notes: [31, 43, 50, 55, 57, 62], cutoff: 2050, pad: 0.46, sub: 0.30, air: 0.22, airFreq: 2600 },
  { at: 121.0, notes: [38, 45, 54, 57, 61, 64], cutoff: 2500, pad: 0.52, sub: 0.38, air: 0.26, airFreq: 3200 },
  { at: 131.0, notes: [36, 43, 52, 55, 59, 64], cutoff: 2650, pad: 0.55, sub: 0.44, air: 0.30, airFreq: 3400 },
  { at: 147.5, notes: [43, 50, 54, 57, 59, 66], cutoff: 3200, pad: 0.58, sub: 0.48, air: 0.28, airFreq: 3800 },
];

const FOLEY_CUES = [
  { t: 7.7, hit: 'glitch', pan: 0.0 },
  { t: 17.5, hit: 'lock', pan: 0.2 },
  { t: 21.6, hit: 'dissolve', pan: 0.0 },
  { t: 29.8, hit: 'scan', pan: -0.3 },
  { t: 38.4, hit: 'power', pan: 0.0 },
  { t: 42.4, hit: 'weave', pan: 0.0 },
  { t: 46.8, hit: 'settle', pan: -0.2 },
  { t: 55.4, hit: 'impact', pan: 0.0 },
  { t: 60.0, hit: 'scan', pan: 0.2 },
  { t: 62.5, hit: 'drop', pan: -0.25 },
  { t: 65.8, hit: 'reveal', pan: 0.0 },
  { t: 69.8, hit: 'laser', pan: 0.28 },
  { t: 72.0, hit: 'laser', pan: -0.28 },
  { t: 75.2, hit: 'annihilate', pan: 0.3 },
  { t: 76.6, hit: 'annihilate', pan: -0.3 },
  { t: 78.2, hit: 'land', pan: 0.0 },
  { t: 85.4, hit: 'settle', pan: 0.0 },
  { t: 100.2, hit: 'whoosh', pan: 0.0 },
  { t: 107.8, hit: 'land', pan: 0.2 },
  { t: 121.4, hit: 'reveal', pan: 0.0 },
  { t: 131.5, hit: 'scan', pan: 0.0 },
  { t: 149.2, hit: 'lock', pan: 0.0 },
  { t: 154.0, hit: 'brand', pan: 0.0 },
];

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.lastT = 0;
    this.lastRealTime = 0;
    this.stepIdx = 0;
    this.melodyAccum = 0;
    this.lastNoteTime = -10;
    this.activeChord = CHORD_KEYFRAMES[0];

    this.masterGain = null;
    this.spaceBus = null;
    this.padOscs = [];
    this.padFilter = null;
    this.padGain = null;
    this.subOsc = null;
    this.subGain = null;
    this.airFilter = null;
    this.airGain = null;
    this.bloomWave = null;
    this.haloWave = null;
    this.airBuf = null;
  }

  initGraph() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    const ctx = new AudioCtx();
    this.ctx = ctx;

    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 32;
    hp.Q.value = 0.5;

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 18;
    comp.ratio.value = 3;
    comp.attack.value = 0.03;
    comp.release.value = 0.45;

    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    this.masterGain = masterGain;

    const shaper = ctx.createWaveShaper();
    const curve = new Float32Array(2049);
    for (let i = 0; i < curve.length; i++) {
      const x = (i / (curve.length - 1)) * 2 - 1;
      curve[i] = 0.88 * Math.tanh(x / 0.88);
    }
    shaper.curve = curve;
    shaper.oversample = '2x';
    hp.connect(comp).connect(masterGain).connect(shaper).connect(ctx.destination);

    const spaceIn = ctx.createGain();
    const dryGain = ctx.createGain();
    dryGain.gain.value = 0.64;
    const conv = ctx.createConvolver();
    conv.normalize = false;
    conv.buffer = createStereoReverbIR(ctx, 2.8);
    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.84;

    spaceIn.connect(dryGain).connect(hp);
    spaceIn.connect(conv).connect(wetGain).connect(hp);

    for (const [delaySec, panVal] of [[0.043, -0.78], [0.079, 0.78], [0.127, -0.36]]) {
      const d = ctx.createDelay(0.2);
      d.delayTime.value = delaySec;
      const g = ctx.createGain();
      g.gain.value = 0.11;
      const p = ctx.createStereoPanner();
      p.pan.value = panVal;
      spaceIn.connect(d).connect(g).connect(p).connect(hp);
    }
    this.spaceBus = spaceIn;

    this.bloomWave = ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 1, 0.2, 0.07, 0.025, 0.008]));
    this.haloWave = ctx.createPeriodicWave(new Float32Array(6), new Float32Array([0, 0.7, 0.35, 0.06, 0.09, 0.01]));
    this.airBuf = createAirNoiseBuffer(ctx, 4.0);

    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 1000;
    this.padFilter.Q.value = 0.6;
    this.padGain = ctx.createGain();
    this.padGain.gain.value = 0.08;
    this.padFilter.connect(this.padGain).connect(spaceIn);

    const initNotes = CHORD_KEYFRAMES[0].notes;
    for (let i = 0; i < 6; i++) {
      const osc = ctx.createOscillator();
      osc.setPeriodicWave(i % 2 === 0 ? this.bloomWave : this.haloWave);
      osc.frequency.value = midiToHz(initNotes[i]);
      osc.detune.value = (i - 2.5) * 3.5;
      const vGain = ctx.createGain();
      vGain.gain.value = 0.13;
      const vPan = ctx.createStereoPanner();
      vPan.pan.value = (i / 5 - 0.5) * 1.1;
      osc.connect(vGain).connect(vPan).connect(this.padFilter);
      osc.start();
      this.padOscs.push(osc);
    }

    this.subOsc = ctx.createOscillator();
    this.subOsc.type = 'sine';
    this.subOsc.frequency.value = midiToHz(initNotes[0]);
    this.subGain = ctx.createGain();
    this.subGain.gain.value = 0.06;
    this.subOsc.connect(this.subGain).connect(hp);
    this.subOsc.start();

    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.airBuf;
    airSrc.loop = true;
    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = 'bandpass';
    this.airFilter.frequency.value = 1500;
    this.airFilter.Q.value = 0.7;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.02;
    airSrc.connect(this.airFilter).connect(this.airGain).connect(spaceIn);
    airSrc.start();

    return ctx;
  }

  setEnabled(flag) {
    this.enabled = !!flag;
    if (this.enabled) {
      const ctx = this.initGraph();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const now = ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.68, now, 0.25);
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0.0001, now, 0.08);
    }
  }

  chordAt(t) {
    let cur = CHORD_KEYFRAMES[0];
    for (const kf of CHORD_KEYFRAMES) {
      if (t >= kf.at) cur = kf;
    }
    return cur;
  }

  syncToTime(t, isJump = false) {
    if (!this.enabled || !this.ctx) {
      this.lastT = t;
      return;
    }
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const kf = this.chordAt(t);
    if (kf !== this.activeChord || isJump) {
      this.activeChord = kf;
      const glide = isJump ? 0.08 : 0.3;
      kf.notes.forEach((m, i) => {
        if (this.padOscs[i]) this.padOscs[i].frequency.setTargetAtTime(midiToHz(m), now, glide);
      });
      this.subOsc.frequency.setTargetAtTime(midiToHz(kf.notes[0]), now, glide);
    }
    this.padFilter.frequency.setTargetAtTime(kf.cutoff, now, 0.22);
    this.padGain.gain.setTargetAtTime(kf.pad * 0.19, now, 0.22);
    this.subGain.gain.setTargetAtTime(kf.sub * 0.16, now, 0.22);
    this.airFilter.frequency.setTargetAtTime(kf.airFreq, now, 0.25);
    this.airGain.gain.setTargetAtTime(kf.air * 0.045, now, 0.25);

    if (isJump || Math.abs(t - this.lastT) > 2.5) {
      this.lastT = t;
      this.lastRealTime = now;
      return;
    }

    const dtT = t - this.lastT;
    const dtReal = Math.min(0.08, Math.max(0.005, now - this.lastRealTime));
    this.lastRealTime = now;
    if (Math.abs(dtT) > 1e-4) {
      const speed = clamp(Math.abs(dtT) / dtReal / 2.0, 0.18, 1.0);
      this.melodyAccum += dtReal * (0.72 + 1.2 * speed);
      if (this.melodyAccum >= 1.0 && now - this.lastNoteTime > 0.35) {
        this.melodyAccum -= 1.0;
        this.lastNoteTime = now;
        this.playGenerativeStep(now + 0.01, dtT > 0 ? 1 : -1, speed);
      }
    }

    const lo = Math.min(this.lastT, t);
    const hi = Math.max(this.lastT, t);
    for (const cue of FOLEY_CUES) {
      if (cue.t > lo && cue.t <= hi) this.triggerFoley(now + 0.01, cue.hit, cue.pan);
    }
    this.lastT = t;
  }

  playGenerativeStep(when, dir, speed) {
    const { scale, root } = deriveConsonantScale(this.activeChord.notes);
    const pat = dir > 0 ? MELODY_UP : MELODY_DN;
    const step = this.stepIdx % 8;
    const deg = pat[step];
    const midi = scale[deg % scale.length];
    const pan = Math.sin(this.stepIdx * 1.6) * 0.55;

    this.playVoice(when, midi, 'tine', 0.36, 2.3, pan * 0.6);
    if (step % 3 === 0) this.playVoice(when, scale[(deg + 2) % scale.length], 'bloom', 0.22, 3.0, -pan * 0.5);
    if (step % 2 === 0 && speed > 0.25) this.playVoice(when, scale[(deg + 2) % scale.length] + 12, 'halo', 0.18, 2.6, -pan);
    if (step === 0) this.playVoice(when, root, 'sub', 0.22, 2.6, 0);
    this.stepIdx += 1;
  }

  playVoice(when, midi, voice, vel, dur, panVal) {
    const ctx = this.ctx;
    if (!ctx || !this.spaceBus) return;
    const freq = midiToHz(clamp(midi, 28, 98));
    const end = when + dur;

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    const cut = voice === 'sub' ? 240 : voice === 'bloom' ? 1400 : voice === 'tine' ? 2400 : 3200;
    lp.frequency.setValueAtTime(cut * 0.7, when);
    lp.frequency.linearRampToValueAtTime(cut, when + dur * 0.3);
    lp.frequency.exponentialRampToValueAtTime(cut * 0.5, end);

    const env = ctx.createGain();
    const atk = voice === 'tine' ? 0.035 : voice === 'bloom' ? 0.55 : 0.7;
    env.gain.setValueAtTime(0.0005, when);
    env.gain.linearRampToValueAtTime(vel * 0.24, when + atk);
    env.gain.exponentialRampToValueAtTime(0.0005, end);

    const pan = ctx.createStereoPanner();
    pan.pan.value = clamp(panVal, -0.85, 0.85);
    lp.connect(env).connect(pan).connect(this.spaceBus);

    if (voice === 'tine') {
      const car = ctx.createOscillator();
      car.type = 'sine';
      car.frequency.value = freq;
      const mod = ctx.createOscillator();
      mod.frequency.value = freq * 2;
      const modG = ctx.createGain();
      modG.gain.setValueAtTime(freq * 0.32, when);
      modG.gain.exponentialRampToValueAtTime(freq * 0.012, when + 0.6);
      mod.connect(modG).connect(car.frequency);
      car.connect(lp);
      car.start(when);
      mod.start(when);
      car.stop(end);
      mod.stop(end);
    } else if (voice === 'sub') {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(lp);
      osc.start(when);
      osc.stop(end);
    } else {
      for (const det of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.setPeriodicWave(voice === 'bloom' ? this.bloomWave : this.haloWave);
        osc.frequency.value = freq;
        osc.detune.value = det;
        osc.connect(lp);
        osc.start(when);
        osc.stop(end);
      }
    }
  }

  triggerFoley(when, hit, panVal = 0) {
    const ctx = this.ctx;
    if (!ctx || !this.spaceBus) return;
    const notes = this.activeChord.notes;
    const top = (i) => notes[notes.length - 1 - (i % notes.length)] + 12;

    if (hit === 'whoosh' || hit === 'scan' || hit === 'weave') {
      this.playWhoosh(when, hit === 'scan' ? 0.9 : 0.65, 450, 4200, 0.25, panVal - 0.3, panVal + 0.3);
    } else if (hit === 'dissolve') {
      this.playWhoosh(when, 1.2, 5200, 500, 0.28, -0.3, 0.3);
      this.playVoice(when + 0.05, top(0) + 12, 'halo', 0.22, 2.2, -0.35);
      this.playVoice(when + 0.16, top(1) + 12, 'tine', 0.24, 2.4, 0.35);
    } else if (hit === 'power' || hit === 'impact' || hit === 'drop') {
      this.playImpact(when, hit === 'impact' ? 0.44 : 0.32, panVal);
      if (hit === 'power') this.playWhoosh(when, 1.1, 180, 1800, 0.22, -0.25, 0.25);
    } else if (hit === 'lock' || hit === 'settle') {
      [0, 1, 2].forEach((i) => this.playVoice(when + i * 0.045, top(i), 'tine', 0.26, 2.0, (i - 1) * 0.3));
    } else if (hit === 'glitch') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(140, when);
      osc.frequency.setValueAtTime(82, when + 0.05);
      osc.frequency.setValueAtTime(215, when + 0.1);
      g.gain.setValueAtTime(0.085, when);
      g.gain.exponentialRampToValueAtTime(0.001, when + 0.24);
      osc.connect(g).connect(this.spaceBus);
      osc.start(when);
      osc.stop(when + 0.26);
    } else if (hit === 'laser') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      const p = ctx.createStereoPanner();
      p.pan.value = panVal;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(340, when);
      osc.frequency.exponentialRampToValueAtTime(1380, when + 0.28);
      g.gain.setValueAtTime(0.001, when);
      g.gain.linearRampToValueAtTime(0.11, when + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0008, when + 0.38);
      osc.connect(g).connect(p).connect(this.spaceBus);
      osc.start(when);
      osc.stop(when + 0.4);
      this.playVoice(when + 0.22, top(0), 'tine', 0.28, 2.2, panVal);
    } else if (hit === 'annihilate') {
      this.playImpact(when, 0.5, panVal);
      this.playWhoosh(when, 0.45, 3600, 280, 0.36, panVal, -panVal);
    } else if (hit === 'land' || hit === 'reveal') {
      if (hit === 'land') this.playImpact(when, 0.45, 0);
      [0, 1, 2, 3].forEach((i) => this.playVoice(when + i * 0.06, top(i), 'tine', 0.3, 3.0, (i - 1.5) * 0.28));
    } else if (hit === 'brand') {
      this.playWhoosh(when, 0.65, 500, 4000, 0.25, -0.4, 0.4);
      [57, 62, 66, 69, 74, 78].forEach((m, i) => {
        this.playVoice(when + 0.04 * i, m, 'tine', 0.34 - i * 0.02, 4.2, (i - 2.5) * 0.22);
      });
    }
  }

  playWhoosh(when, dur, f0, f1, level, pan0, pan1) {
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.airBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.4;
    bp.frequency.setValueAtTime(f0, when);
    bp.frequency.exponentialRampToValueAtTime(Math.max(40, f1), when + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, when);
    g.gain.linearRampToValueAtTime(level * 0.26, when + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0008, when + dur);
    const p = ctx.createStereoPanner();
    p.pan.setValueAtTime(clamp(pan0, -0.85, 0.85), when);
    p.pan.linearRampToValueAtTime(clamp(pan1, -0.85, 0.85), when + dur);
    src.connect(bp).connect(g).connect(p).connect(this.spaceBus);
    src.start(when);
    src.stop(when + dur + 0.05);
  }

  playImpact(when, level, panVal = 0) {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(115, when);
    osc.frequency.exponentialRampToValueAtTime(34, when + 0.32);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level * 0.36, when);
    g.gain.exponentialRampToValueAtTime(0.0008, when + 0.38);
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(panVal, -0.85, 0.85);
    osc.connect(g).connect(p).connect(this.spaceBus);
    osc.start(when);
    osc.stop(when + 0.4);
  }
}
