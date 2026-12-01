/**
 * Rex-Omni v3.0 — MotionHarness-Grade 3-Layer Real-Time Web Audio Cinema Conductor
 *
 * Layer 1: Continuous 6-Voice Chord Bed (16 chord keyframes over 180s with 0.25s portamento glide,
 *          warm detuned pad + sub bass + stereo air noise + dynamic LP cutoff 850Hz–3600Hz & tension).
 * Layer 2: 5-Voice Generative Consonant-Pentatonic Melody (`deriveConsonantScale` from active chord,
 *          weaving `tine` FM bell, `bloom` warm swell, `halo` +1oct shimmer, `air` sweep, `sub` root).
 * Layer 3: Compound Multi-Layer Foley Events (`whoosh` + `impact` + stereo `bell/glass` cascade)
 *          routed through a Studio Mastering Chain:
 *          2.8s Stereo Convolver Reverb + 3-Tap Delay (43/79/127ms) + DynamicsCompressor + tanh Tape Soft-Clip.
 */
import { SOUND_MARKS } from '../timeline.js';

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/**
 * 16 Cinema Chord Keyframes (6 MIDI voices each) spanning 0..180s.
 * Mirrors the exact narrative arc: curiosity -> precision -> SFT glitch tension -> GRPO purge resolve -> finale.
 */
const CHORD_SCORE = [
  { t: 0,   name: 'Dm9',     notes: [50, 57, 60, 64, 65, 69], cutoff: 1100, tension: 0.18 },
  { t: 12,  name: 'Bbmaj7',  notes: [46, 53, 57, 60, 62, 65], cutoff: 1350, tension: 0.28 },
  { t: 18,  name: 'Gm9',     notes: [43, 50, 53, 57, 58, 62], cutoff: 1650, tension: 0.45 },
  { t: 25,  name: 'Fmaj9',   notes: [41, 48, 52, 55, 57, 60], cutoff: 1850, tension: 0.22 },
  { t: 38,  name: 'Am9',     notes: [45, 52, 55, 59, 60, 64], cutoff: 2100, tension: 0.25 },
  { t: 50,  name: 'Ebmaj7',  notes: [39, 46, 50, 53, 55, 58], cutoff: 2350, tension: 0.20 },
  { t: 63,  name: 'Cmaj9',   notes: [48, 55, 59, 62, 64, 67], cutoff: 2500, tension: 0.18 },
  { t: 77,  name: 'Gm9',     notes: [43, 50, 53, 57, 58, 62], cutoff: 2150, tension: 0.26 },
  { t: 91,  name: 'Dm9',     notes: [50, 57, 60, 64, 65, 69], cutoff: 2400, tension: 0.24 },
  { t: 104, name: 'Bbmaj7',  notes: [46, 53, 57, 60, 62, 65], cutoff: 1750, tension: 0.35 },
  { t: 112, name: 'C#dim7',  notes: [49, 52, 55, 58, 61, 64], cutoff: 2950, tension: 0.82 },
  { t: 124, name: 'G7alt',   notes: [43, 49, 53, 56, 59, 63], cutoff: 3450, tension: 0.96 },
  { t: 130, name: 'Fm9',     notes: [41, 48, 51, 55, 56, 60], cutoff: 2600, tension: 0.62 },
  { t: 144, name: 'Dmaj9',   notes: [50, 57, 61, 64, 66, 69], cutoff: 3600, tension: 0.12 },
  { t: 157, name: 'Gmaj9',   notes: [43, 50, 54, 57, 59, 62], cutoff: 2250, tension: 0.15 },
  { t: 170, name: 'Dmaj9',   notes: [50, 57, 61, 64, 66, 73], cutoff: 1900, tension: 0.08 },
];

/**
 * Derive a consonant 5-note upper scale from the active 6-voice chord (avoids half-step clashes).
 */
function deriveConsonantScale(chordNotes) {
  const pcs = [...new Set(chordNotes.map((n) => n % 12))];
  const chosen = [];
  for (const pc of pcs) {
    if (!chosen.some((c) => Math.min((c - pc + 12) % 12, (pc - c + 12) % 12) === 1)) {
      chosen.push(pc);
    }
    if (chosen.length >= 5) break;
  }
  const base = 60; // C4 register
  return chosen.map((pc) => base + pc).sort((a, b) => a - b);
}

/**
 * Generate a 2.8-second lush stereo hall impulse response for ConvolverNode.
 */
function createStereoReverbIR(ctx, durationSec = 2.8, decay = 3.2) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const buffer = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      const white = Math.random() * 2 - 1;
      // Gentle lowpass damping over time for warm cinema tail
      const damp = 0.22 + 0.55 * (1 - i / length);
      lp = lp + damp * (white - lp);
      data[i] = lp * env * 0.48;
    }
  }
  return buffer;
}

/**
 * Create an analog tape tanh soft-clipping WaveShaper curve.
 */
function createTapeCurve(drive = 1.45) {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * drive) / Math.tanh(drive);
  }
  return curve;
}

function createNoiseBuffer(ctx, seconds = 2.0) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.96300 * b1 + w * 0.2965164;
      b2 = 0.57000 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.14;
    }
  }
  return buf;
}

export class RexSoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.dryBus = null;
    this.wetBus = null;
    this.padFilter = null;
    this.padVoices = [];
    this.subOsc = null;
    this.airFilter = null;
    this.airGain = null;
    this.noiseBuffer = null;

    this.enabled = false;
    this.lastTime = 0;
    this.lastChordIdx = -1;
    this.lastGenMs = 0;
    this.genStep = 0;
    this.cooldown = new Map();
  }

  init() {
    if (this.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.noiseBuffer = createNoiseBuffer(ctx, 3.0);

    // ---- STUDIO MASTERING CHAIN ----
    // Dry + Wet -> DynamicsCompressor -> tanh Tape Soft-Clipper -> Master Gain -> Destination
    this.master = ctx.createGain();
    this.master.gain.value = 0.0;

    const tape = ctx.createWaveShaper();
    tape.curve = createTapeCurve(1.45);
    tape.oversample = '2x';

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.knee.value = 18;
    comp.ratio.value = 3.5;
    comp.attack.value = 0.012;
    comp.release.value = 0.22;

    this.dryBus = ctx.createGain();
    this.dryBus.gain.value = 0.78;
    this.dryBus.connect(comp);

    // 2.8s Stereo Convolver Reverb + 3-Tap Stereo Delay (43 / 79 / 127 ms)
    this.wetBus = ctx.createGain();
    this.wetBus.gain.value = 0.52;

    const convolver = ctx.createConvolver();
    convolver.buffer = createStereoReverbIR(ctx, 2.8, 3.1);
    const revGain = ctx.createGain();
    revGain.gain.value = 0.65;
    this.wetBus.connect(convolver);
    convolver.connect(revGain);
    revGain.connect(comp);

    const tapTimes = [0.043, 0.079, 0.127];
    const tapPans = [-0.55, 0.45, -0.25];
    tapTimes.forEach((delaySec, idx) => {
      const dNode = ctx.createDelay(0.5);
      dNode.delayTime.value = delaySec;
      const tapGain = ctx.createGain();
      tapGain.gain.value = 0.22 / (idx + 1);
      const tapFilter = ctx.createBiquadFilter();
      tapFilter.type = 'lowpass';
      tapFilter.frequency.value = 2600 - idx * 450;
      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      this.wetBus.connect(dNode);
      dNode.connect(tapFilter);
      tapFilter.connect(tapGain);
      if (panner) {
        panner.pan.value = tapPans[idx];
        tapGain.connect(panner);
        panner.connect(convolver);
        panner.connect(comp);
      } else {
        tapGain.connect(convolver);
      }
    });

    comp.connect(tape);
    tape.connect(this.master);
    this.master.connect(ctx.destination);

    // ---- LAYER 1: CONTINUOUS 6-VOICE CHORD BED + SUB + STEREO AIR ----
    this.padFilter = ctx.createBiquadFilter();
    this.padFilter.type = 'lowpass';
    this.padFilter.frequency.value = 1100;
    this.padFilter.Q.value = 0.9;

    const padBus = ctx.createGain();
    padBus.gain.value = 0.24;
    this.padFilter.connect(padBus);
    padBus.connect(this.dryBus);
    padBus.connect(this.wetBus);

    const initChord = CHORD_SCORE[0].notes;
    for (let i = 0; i < 6; i++) {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = i < 2 ? 'triangle' : 'sine';
      oscB.type = 'sawtooth';
      const hz = midiToHz(initChord[i]);
      oscA.frequency.value = hz;
      oscB.frequency.value = hz * 1.0035; // lush analog detune

      const vGain = ctx.createGain();
      vGain.gain.value = i < 2 ? 0.16 : 0.11;
      const bGain = ctx.createGain();
      bGain.gain.value = 0.18;

      const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      oscA.connect(vGain);
      oscB.connect(bGain);
      bGain.connect(vGain);
      if (panner) {
        panner.pan.value = ((i / 5) - 0.5) * 0.85;
        vGain.connect(panner);
        panner.connect(this.padFilter);
      } else {
        vGain.connect(this.padFilter);
      }
      oscA.start();
      oscB.start();
      this.padVoices.push({ oscA, oscB });
    }

    // Continuous Sub Bass (-1 octave below root)
    this.subOsc = ctx.createOscillator();
    this.subOsc.type = 'sine';
    this.subOsc.frequency.value = midiToHz(initChord[0] - 12);
    const subGain = ctx.createGain();
    subGain.gain.value = 0.18;
    this.subOsc.connect(subGain);
    subGain.connect(this.dryBus);
    this.subOsc.start();

    // Continuous Stereo Air Bed
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = this.noiseBuffer;
    airSrc.loop = true;
    this.airFilter = ctx.createBiquadFilter();
    this.airFilter.type = 'bandpass';
    this.airFilter.frequency.value = 1400;
    this.airFilter.Q.value = 1.6;
    this.airGain = ctx.createGain();
    this.airGain.gain.value = 0.032;
    airSrc.connect(this.airFilter);
    this.airFilter.connect(this.airGain);
    this.airGain.connect(this.wetBus);
    airSrc.start();
  }

  toggle() {
    this.init();
    if (!this.ctx) return false;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    this.enabled = !this.enabled;
    const now = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(this.enabled ? 0.68 : 0.0, now, 0.14);
    return this.enabled;
  }

  getChordIndex(t) {
    for (let i = CHORD_SCORE.length - 1; i >= 0; i--) {
      if (t >= CHORD_SCORE[i].t) return i;
    }
    return 0;
  }

  update(t) {
    const prev = this.lastTime;
    const dt = Math.abs(t - prev);
    this.lastTime = t;
    if (!this.enabled || !this.ctx) return;

    const now = this.ctx.currentTime;
    const cIdx = this.getChordIndex(t);
    const chord = CHORD_SCORE[cIdx];

    // Layer 1: Smooth 0.25s portamento glide on chord keyframe changes
    if (cIdx !== this.lastChordIdx) {
      this.lastChordIdx = cIdx;
      const glide = 0.26;
      this.padVoices.forEach((v, i) => {
        const hz = midiToHz(chord.notes[i]);
        v.oscA.frequency.setTargetAtTime(hz, now, glide);
        v.oscB.frequency.setTargetAtTime(hz * (1.003 + chord.tension * 0.004), now, glide);
      });
      this.subOsc.frequency.setTargetAtTime(midiToHz(chord.notes[0] - 12), now, 0.3);
    }

    // Continuous filter & air breathing
    const breathe = Math.sin(now * 0.65) * 180;
    this.padFilter.frequency.setTargetAtTime(chord.cutoff + breathe, now, 0.25);
    this.airFilter.frequency.setTargetAtTime(1100 + chord.tension * 1800, now, 0.3);
    this.airGain.gain.setTargetAtTime(0.024 + chord.tension * 0.04, now, 0.3);

    // Layer 2: Velocity-responsive 5-Voice Consonant Generative Melody
    const nowMs = performance.now();
    const speedBoost = Math.min(2.2, 1.0 + dt * 14.0);
    const intervalMs = Math.max(190, (540 - chord.tension * 220) / speedBoost);
    if (nowMs - this.lastGenMs > intervalMs) {
      this.lastGenMs = nowMs;
      const scale = deriveConsonantScale(chord.notes);
      const noteMidi = scale[this.genStep % scale.length];
      this.playGenerativeVoice(noteMidi, chord.tension, this.genStep);
      this.genStep++;
    }

    // Layer 3: Compound Multi-Layer Foley Events
    if (dt > 4.0) return;
    for (let i = 0; i < SOUND_MARKS.length; i++) {
      const m = SOUND_MARKS[i];
      if ((prev < m.t && t >= m.t) || (prev > m.t && t <= m.t)) {
        const lastPlayed = this.cooldown.get(i) || 0;
        if (nowMs - lastPlayed > 420) {
          this.cooldown.set(i, nowMs);
          this.triggerCompoundFoley(m, chord);
        }
      }
    }
  }

  /** Layer 2: 5 interwoven timbres (tine FM bell, bloom swell, halo shimmer, air, sub) */
  playGenerativeVoice(midi, tension, step) {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const voiceKind = step % 5;
    const pan = ((step * 37) % 100 / 100 - 0.5) * 1.1;
    const panner = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    if (panner) {
      panner.pan.value = pan;
      panner.connect(this.dryBus);
      panner.connect(this.wetBus);
    }
    const dest = panner || this.wetBus;

    if (voiceKind === 0 || voiceKind === 2) {
      // FM Tine Electric Piano / Celesta Bell
      const freq = midiToHz(midi + (voiceKind === 2 ? 12 : 0));
      const carrier = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      const gain = ctx.createGain();
      carrier.type = 'sine';
      carrier.frequency.value = freq;
      mod.type = 'sine';
      mod.frequency.value = freq * 2.0;
      modGain.gain.setValueAtTime(freq * (0.9 + tension * 0.8), now);
      modGain.gain.exponentialRampToValueAtTime(1.0, now + 0.35);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.075, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.95);

      mod.connect(modGain);
      modGain.connect(carrier.frequency);
      carrier.connect(gain);
      gain.connect(dest);
      carrier.start(now); mod.start(now);
      carrier.stop(now + 1.0); mod.stop(now + 1.0);
    } else if (voiceKind === 1) {
      // Bloom Warm Swell
      const freq = midiToHz(midi);
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const gain = ctx.createGain();
      o1.type = 'triangle'; o2.type = 'sine';
      o1.frequency.value = freq; o2.frequency.value = freq * 1.004;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.055, now + 0.25);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
      o1.connect(gain); o2.connect(gain); gain.connect(dest);
      o1.start(now); o2.start(now);
      o1.stop(now + 1.35); o2.stop(now + 1.35);
    } else if (voiceKind === 3) {
      // Halo +1 Octave Shimmer
      const freq = midiToHz(midi + 24);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.032, now + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.0006, now + 1.1);
      osc.connect(gain); gain.connect(this.wetBus);
      osc.start(now); osc.stop(now + 1.15);
    } else {
      // Gentle Sub Root Pulse
      const freq = midiToHz(midi - 24);
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.08, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.75);
      osc.connect(gain); gain.connect(this.dryBus);
      osc.start(now); osc.stop(now + 0.8);
    }
  }

  /** Layer 3: Compound Foley (Whoosh + Sub Impact + Stereo Glass/Bell Arpeggio) */
  triggerCompoundFoley(mark, chord) {
    const ctx = this.ctx;
    const now = ctx.currentTime;

    // 1) Filtered Noise Whoosh
    if (['sweep', 'purge', 'split', 'collapse', 'finale', 'filter'].includes(mark.type)) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.4;
      bp.frequency.setValueAtTime(mark.type === 'purge' ? 320 : 1800, now);
      bp.frequency.exponentialRampToValueAtTime(mark.type === 'purge' ? 4200 : 420, now + 0.55);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.18, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0008, now + 0.65);
      src.connect(bp); bp.connect(g); g.connect(this.wetBus);
      src.start(now); src.stop(now + 0.7);
    }

    // 2) Sub Impact Thump (110Hz -> 34Hz)
    if (['purge', 'alarm', 'collapse', 'split', 'finale'].includes(mark.type)) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(115, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.32);
      g.gain.setValueAtTime(0.26, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      osc.connect(g); g.connect(this.dryBus);
      osc.start(now); osc.stop(now + 0.55);
    }

    // 3) Stereo Bell/Glass Cascade or Glitch Burst
    if (mark.type === 'glitch' || mark.type === 'alarm') {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(mark.freq, now);
      osc.frequency.setValueAtTime(mark.freq * 0.71, now + 0.07);
      osc.frequency.setValueAtTime(mark.freq * 1.24, now + 0.14);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(g); g.connect(this.wetBus);
      osc.start(now); osc.stop(now + 0.32);
    } else {
      const notes = mark.type === 'purge' || mark.type === 'finale'
        ? chord.notes.slice(0, 5)
        : [chord.notes[2], chord.notes[4]];
      notes.forEach((m, idx) => {
        const delay = idx * 0.055;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = midiToHz(m + 12);
        g.gain.setValueAtTime(0.0001, now + delay);
        g.gain.linearRampToValueAtTime(0.085 / Math.sqrt(notes.length), now + delay + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0008, now + delay + 1.45);
        osc.connect(g); g.connect(this.wetBus);
        osc.start(now + delay); osc.stop(now + delay + 1.5);
      });
    }
  }
}
