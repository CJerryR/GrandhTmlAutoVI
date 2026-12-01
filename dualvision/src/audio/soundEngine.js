// MotionHarness-Grade 3-Layer Real-Time Web Audio Conductor for DUALVISION (195s · 28 Beats)
// Layer 1: Continuous 6-Voice Harmonic Chord Bed (16 chord keyframes w/ smooth portamento + Sub + Stereo Air)
// Layer 2: 5-Voice Generative Consonant Pentatonic Melody (tine / bloom / halo / air / sub) driven by progress & scroll speed
// Layer 3: Compound Multi-Timbre Foley + Studio Mastering Bus (2.8s Stereo Convolver Reverb + 43/79/127ms 3-Tap Delay + Compressor + tanh Tape Soft-Clipper)

const midiToHz = (m) => 440 * 2 ** ((m - 69) / 12);

// 16 Cinematic 6-Voice Chord Keyframes across 195s (Dm9 -> Bbmaj7 -> Gm9 -> A7alt -> ... -> Dmaj9 resolve)
const CHORD_SCORE = [
  { t: 0, root: 50, notes: [50, 57, 60, 64, 65, 69], cutoff: 1100, tension: 0.2 }, // Dm9 (Clear Night)
  { t: 12, root: 46, notes: [46, 53, 57, 60, 62, 65], cutoff: 820, tension: 0.45 }, // Bbmaj7 (Darkness/Fog)
  { t: 21, root: 43, notes: [43, 50, 53, 57, 58, 62], cutoff: 1800, tension: 0.35 }, // Gm9 (Thermal Scan)
  { t: 33, root: 45, notes: [45, 52, 55, 58, 61, 64], cutoff: 1300, tension: 0.6 }, // A7alt (IR Color Loss)
  { t: 39, root: 50, notes: [50, 57, 60, 64, 69, 72], cutoff: 2100, tension: 0.3 }, // Dm9 wide (Voxel Split)
  { t: 51, root: 48, notes: [48, 55, 58, 62, 67, 70], cutoff: 2300, tension: 0.35 }, // Cm9 (Registration)
  { t: 57, root: 41, notes: [41, 48, 51, 55, 56, 60], cutoff: 1500, tension: 0.72 }, // Fm9 (Addition Pollution)
  { t: 69, root: 40, notes: [40, 47, 50, 54, 58, 62], cutoff: 2800, tension: 0.92 }, // Em7b5 / Tension (4N^2 Wall)
  { t: 77, root: 50, notes: [50, 57, 62, 64, 69, 74], cutoff: 1650, tension: 0.28 }, // Dsus2/9 (Macro Query)
  { t: 88, root: 46, notes: [46, 53, 57, 60, 65, 69], cutoff: 2200, tension: 0.38 }, // Bbmaj9 (Softmax Pillars)
  { t: 101, root: 43, notes: [43, 50, 53, 57, 62, 67], cutoff: 2600, tension: 0.55 }, // Gm9 (Cones r=1)
  { t: 111, root: 45, notes: [45, 52, 57, 62, 64, 69], cutoff: 3400, tension: 0.85 }, // Asus4 (Pre-Collapse)
  { t: 116, root: 50, notes: [50, 57, 62, 66, 69, 76], cutoff: 3600, tension: 0.18 }, // Dmaj9 (2N->N Collapse Climax!)
  { t: 125, root: 48, notes: [48, 55, 60, 62, 67, 71], cutoff: 2100, tension: 0.45 }, // Cmaj9 (Deg-Aware Gate)
  { t: 143, root: 45, notes: [45, 52, 55, 59, 64, 67], cutoff: 2500, tension: 0.35 }, // Am9 (DV-204K Loop)
  { t: 163, root: 46, notes: [46, 53, 57, 60, 65, 72], cutoff: 3100, tension: 0.25 }, // Bbmaj9 (DV-500 Showdown)
  { t: 184, root: 50, notes: [50, 57, 62, 66, 69, 78], cutoff: 2400, tension: 0.08 }, // Dmaj9 Resolve (Finale)
];

// Derive consonant pentatonic scale from active chord (removes dissonant semitones)
function deriveConsonantScale(chord) {
  const r = chord.root % 12;
  const isMajor = chord.notes.some((n) => (n - chord.root + 120) % 12 === 4);
  const intervals = isMajor ? [0, 2, 4, 7, 9] : [0, 3, 5, 7, 10];
  const scale = [];
  for (const oct of [60, 72, 84]) {
    for (const iv of intervals) scale.push(oct + ((r + iv) % 12));
  }
  return scale.sort((a, b) => a - b);
}

// Compound Multi-Timbre Foley Marks synced to the 28 micro-beats
const FOLEY_MARKS = [
  { t: 14.0, kind: "fogWhoosh" },
  { t: 21.2, kind: "thermalSweep" },
  { t: 39.2, kind: "voxelCrystal" },
  { t: 69.5, kind: "overloadImpact" },
  { t: 77.2, kind: "microFocus" },
  { t: 88.5, kind: "glassArp" },
  { t: 101.2, kind: "conePulse", pitch: 0 },
  { t: 106.2, kind: "conePulse", pitch: 2 },
  { t: 111.2, kind: "conePulse", pitch: 4 },
  { t: 115.6, kind: "collapseClimax" },
  { t: 131.2, kind: "fogWhoosh" },
  { t: 143.2, kind: "glassArp" },
  { t: 163.2, kind: "voxelCrystal" },
  { t: 184.2, kind: "finaleBloom" },
];

function createStereoReverbIR(ctx, seconds = 2.8) {
  const rate = ctx.sampleRate;
  const len = Math.floor(rate * seconds);
  const buf = ctx.createBuffer(2, len, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const t = i / len;
      const env = (1 - t) ** 2.6 * (i < rate * 0.03 ? i / (rate * 0.03) : 1);
      const white = Math.random() * 2 - 1;
      lp = lp * 0.55 + white * 0.45;
      data[i] = lp * env * 0.6;
    }
  }
  return buf;
}

function createNoiseBuffer(ctx, seconds = 2.0) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const data = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  return buf;
}

function createTapeCurve() {
  const n = 2048;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 1.45);
  }
  return curve;
}

export function createSoundEngine() {
  let ctx = null;
  let masterGain = null;
  let dryBus = null;
  let reverbSend = null;
  let delaySend = null;
  let noiseBuf = null;

  // Layer 1: Continuous 6-Voice Pad + Sub + Stereo Air
  let padFilter = null;
  let padVoices = [];
  let subOsc = null;
  let subGain = null;
  let airFilter = null;
  let airGain = null;

  let enabled = false;
  let lastT = -1;
  let currentChordIdx = -1;
  let nextMelodyTime = 0;
  let melodyStep = 0;

  function initAudioGraph() {
    if (ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    ctx = new AudioCtx({ latencyHint: "interactive" });
    noiseBuf = createNoiseBuffer(ctx, 2.5);

    // --- Studio Mastering Chain: Dry + 2.8s Stereo Convolver Reverb + 3-Tap Delay (43/79/127ms) -> Compressor -> tanh Tape Shaper -> Master ---
    const shaper = ctx.createWaveShaper();
    shaper.curve = createTapeCurve();
    shaper.oversample = "2x";

    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 12;
    comp.ratio.value = 4;
    comp.attack.value = 0.008;
    comp.release.value = 0.18;

    masterGain = ctx.createGain();
    masterGain.gain.value = 0.0;

    comp.connect(shaper);
    shaper.connect(masterGain);
    masterGain.connect(ctx.destination);

    dryBus = ctx.createGain();
    dryBus.gain.value = 0.85;
    dryBus.connect(comp);

    // 2.8s Stereo Convolution Reverb
    const convolver = ctx.createConvolver();
    convolver.buffer = createStereoReverbIR(ctx, 2.8);
    const revWet = ctx.createGain();
    revWet.gain.value = 0.52;
    reverbSend = ctx.createGain();
    reverbSend.gain.value = 1.0;
    reverbSend.connect(convolver);
    convolver.connect(revWet);
    revWet.connect(comp);

    // 3-Tap Stereo Delay (43ms, 79ms, 127ms)
    delaySend = ctx.createGain();
    delaySend.gain.value = 0.34;
    const taps = [
      { ms: 0.043, pan: -0.65, g: 0.45 },
      { ms: 0.079, pan: 0.65, g: 0.36 },
      { ms: 0.127, pan: -0.25, g: 0.28 },
    ];
    for (const tap of taps) {
      const d = ctx.createDelay(0.3);
      d.delayTime.value = tap.ms;
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.value = 2800;
      const g = ctx.createGain();
      g.gain.value = tap.g;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      delaySend.connect(d);
      d.connect(lp);
      lp.connect(g);
      if (pan) {
        pan.pan.value = tap.pan;
        g.connect(pan);
        pan.connect(comp);
      } else {
        g.connect(comp);
      }
    }

    // --- Layer 1: Continuous 6-Voice Harmonic Chord Bed ---
    padFilter = ctx.createBiquadFilter();
    padFilter.type = "lowpass";
    padFilter.frequency.value = 1100;
    padFilter.Q.value = 1.4;
    const padBus = ctx.createGain();
    padBus.gain.value = 0.18;
    padFilter.connect(padBus);
    padBus.connect(dryBus);
    padBus.connect(reverbSend);

    const initChord = CHORD_SCORE[0];
    padVoices = initChord.notes.map((midi, idx) => {
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      oscA.type = idx < 2 ? "triangle" : "sine";
      oscB.type = "sawtooth";
      const hz = midiToHz(midi);
      oscA.frequency.value = hz;
      oscB.frequency.value = hz * 1.003; // lush micro-detune
      const gA = ctx.createGain();
      const gB = ctx.createGain();
      gA.gain.value = 0.24;
      gB.gain.value = 0.055;
      const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      const panVal = ((idx / 5) * 2 - 1) * 0.55;
      oscA.connect(gA);
      oscB.connect(gB);
      if (pan) {
        pan.pan.value = panVal;
        gA.connect(pan);
        gB.connect(pan);
        pan.connect(padFilter);
      } else {
        gA.connect(padFilter);
        gB.connect(padFilter);
      }
      oscA.start();
      oscB.start();
      return { oscA, oscB };
    });

    // Sub-Bass Continuous Root
    subOsc = ctx.createOscillator();
    subOsc.type = "sine";
    subOsc.frequency.value = midiToHz(initChord.root - 12);
    subGain = ctx.createGain();
    subGain.gain.value = 0.15;
    subOsc.connect(subGain);
    subGain.connect(dryBus);
    subOsc.start();

    // Stereo Filtered Air Noise Floor
    const airSrc = ctx.createBufferSource();
    airSrc.buffer = noiseBuf;
    airSrc.loop = true;
    airFilter = ctx.createBiquadFilter();
    airFilter.type = "bandpass";
    airFilter.frequency.value = 900;
    airFilter.Q.value = 1.6;
    airGain = ctx.createGain();
    airGain.gain.value = 0.018;
    airSrc.connect(airFilter);
    airFilter.connect(airGain);
    airGain.connect(reverbSend);
    airSrc.start();
  }

  function routeToMaster(node, panVal = 0, sendRev = 0.65, sendDel = 0.45) {
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const out = pan || node;
    if (pan) {
      pan.pan.value = panVal;
      node.connect(pan);
    }
    out.connect(dryBus);
    if (sendRev > 0) {
      const rg = ctx.createGain();
      rg.gain.value = sendRev;
      out.connect(rg);
      rg.connect(reverbSend);
    }
    if (sendDel > 0) {
      const dg = ctx.createGain();
      dg.gain.value = sendDel;
      out.connect(dg);
      dg.connect(delaySend);
    }
  }

  // --- Layer 2: 5-Voice Generative Melody Voices (tine / bloom / halo / air / sub) ---
  function playGenerativeVoice(voiceKind, midi, vel, panVal) {
    const now = ctx.currentTime;
    const hz = midiToHz(midi);

    if (voiceKind === "tine") {
      // FM Electric Piano Bell
      const mod = ctx.createOscillator();
      const modG = ctx.createGain();
      const car = ctx.createOscillator();
      const g = ctx.createGain();
      mod.frequency.value = hz * 2.0;
      modG.gain.setValueAtTime(hz * 1.4, now);
      modG.gain.exponentialRampToValueAtTime(1.0, now + 0.35);
      car.type = "sine";
      car.frequency.value = hz;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.11 * vel, now + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.6);
      mod.connect(modG);
      modG.connect(car.frequency);
      car.connect(g);
      routeToMaster(g, panVal, 0.7, 0.55);
      mod.start(now);
      car.start(now);
      mod.stop(now + 1.65);
      car.stop(now + 1.65);
    } else if (voiceKind === "bloom") {
      // Dual-oscillator micro-detuned warm swell
      const o1 = ctx.createOscillator();
      const o2 = ctx.createOscillator();
      const g = ctx.createGain();
      o1.type = "triangle";
      o2.type = "sine";
      o1.frequency.value = hz;
      o2.frequency.value = hz * 1.004;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.075 * vel, now + 0.35);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 2.4);
      o1.connect(g);
      o2.connect(g);
      routeToMaster(g, panVal, 0.85, 0.3);
      o1.start(now);
      o2.start(now);
      o1.stop(now + 2.5);
      o2.stop(now + 2.5);
    } else if (voiceKind === "halo") {
      // High-octave crystalline overtone shimmer
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = hz * 2.0;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.045 * vel, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 2.1);
      o.connect(g);
      routeToMaster(g, panVal, 0.95, 0.7);
      o.start(now);
      o.stop(now + 2.2);
    } else if (voiceKind === "air") {
      // Bandpass-swept breathy shimmer
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const bp = ctx.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 6.0;
      bp.frequency.setValueAtTime(hz * 2, now);
      bp.frequency.exponentialRampToValueAtTime(hz * 4, now + 0.9);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.04 * vel, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.1);
      src.connect(bp);
      bp.connect(g);
      routeToMaster(g, panVal, 0.9, 0.4);
      src.start(now);
      src.stop(now + 1.15);
    } else {
      // Sub warm root pulse
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = hz * 0.5;
      g.gain.setValueAtTime(0.0005, now);
      g.gain.linearRampToValueAtTime(0.14 * vel, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 1.2);
      o.connect(g);
      routeToMaster(g, 0, 0.15, 0.0);
      o.start(now);
      o.stop(now + 1.25);
    }
  }

  // --- Layer 3: Compound Multi-Timbre Foley Events ---
  function playWhoosh(fStart, fEnd, dur, gainPeak, panVal = 0) {
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(fStart, now);
    bp.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(gainPeak, now + dur * 0.35);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    src.connect(bp);
    bp.connect(g);
    routeToMaster(g, panVal, 0.85, 0.5);
    src.start(now);
    src.stop(now + dur + 0.05);
  }

  function playSubImpact(fStart, fEnd, dur, peak) {
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = "sine";
    o.frequency.setValueAtTime(fStart, now);
    o.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0008, now + dur);
    o.connect(g);
    routeToMaster(g, 0, 0.35, 0);
    o.start(now);
    o.stop(now + dur + 0.05);
  }

  function triggerFoley(mark, chord) {
    const scale = deriveConsonantScale(chord);
    if (mark.kind === "fogWhoosh") {
      playWhoosh(180, 950, 1.8, 0.14, 0);
      playSubImpact(72, 36, 1.1, 0.2);
    } else if (mark.kind === "thermalSweep") {
      playWhoosh(240, 2600, 1.9, 0.15, -0.35);
      playGenerativeVoice("halo", scale[scale.length - 4], 1.1, 0.35);
    } else if (mark.kind === "voxelCrystal") {
      playWhoosh(400, 1800, 1.1, 0.09, 0);
      [0, 2, 4, 6].forEach((s, i) => {
        setTimeout(() => enabled && playGenerativeVoice("tine", scale[s % scale.length], 0.9, (i - 1.5) * 0.35), i * 110);
      });
    } else if (mark.kind === "overloadImpact") {
      playSubImpact(110, 38, 0.9, 0.28);
      playWhoosh(900, 180, 1.2, 0.16, 0);
    } else if (mark.kind === "microFocus") {
      playGenerativeVoice("halo", scale[8 % scale.length], 0.9, -0.2);
      playGenerativeVoice("tine", scale[5 % scale.length], 0.85, 0.2);
    } else if (mark.kind === "glassArp") {
      [2, 4, 6, 8].forEach((s, i) => {
        setTimeout(() => enabled && playGenerativeVoice("tine", scale[s % scale.length], 0.85, (i - 1.5) * 0.35), i * 95);
      });
    } else if (mark.kind === "conePulse") {
      const idx = (4 + (mark.pitch || 0)) % scale.length;
      playWhoosh(320, 1400, 0.9, 0.09, 0);
      playGenerativeVoice("tine", scale[idx], 1.0, -0.25);
      playGenerativeVoice("halo", scale[(idx + 2) % scale.length], 0.85, 0.25);
    } else if (mark.kind === "collapseClimax") {
      // Compound Cinema Climax: Whoosh + Deep Sub-Bass Drop + Stereo Bell/Glass Cascade!
      playWhoosh(220, 3200, 1.4, 0.18, 0);
      playSubImpact(150, 32, 1.4, 0.36);
      [0, 2, 4, 5, 7, 9].forEach((s, i) => {
        setTimeout(() => enabled && playGenerativeVoice(i % 2 === 0 ? "tine" : "halo", scale[s % scale.length], 1.15, ((i % 2) * 2 - 1) * 0.55), 50 + i * 75);
      });
    } else if (mark.kind === "finaleBloom") {
      playWhoosh(300, 1600, 2.0, 0.1, 0);
      [0, 2, 4, 7].forEach((s, i) => {
        setTimeout(() => enabled && playGenerativeVoice("bloom", scale[s % scale.length], 1.0, (i - 1.5) * 0.4), i * 160);
      });
    }
  }

  function applyChord(idx) {
    const c = CHORD_SCORE[idx];
    const now = ctx.currentTime;
    const glide = 0.28; // Smooth 0.28s portamento between 6-voice chords
    padVoices.forEach((v, i) => {
      const hz = midiToHz(c.notes[i % c.notes.length]);
      v.oscA.frequency.setTargetAtTime(hz, now, glide);
      v.oscB.frequency.setTargetAtTime(hz * (1.003 + c.tension * 0.004), now, glide);
    });
    subOsc.frequency.setTargetAtTime(midiToHz(c.root - 12), now, glide);
    padFilter.frequency.setTargetAtTime(c.cutoff, now, 0.35);
    airFilter.frequency.setTargetAtTime(600 + c.cutoff * 0.6, now, 0.4);
    airGain.gain.setTargetAtTime(0.014 + c.tension * 0.025, now, 0.35);
  }

  return {
    async enable() {
      initAudioGraph();
      if (!ctx) return false;
      if (ctx.state === "suspended") await ctx.resume();
      enabled = true;
      masterGain.gain.cancelScheduledValues(ctx.currentTime);
      masterGain.gain.setTargetAtTime(0.72, ctx.currentTime, 0.25);
      nextMelodyTime = ctx.currentTime + 0.35;
      return true;
    },
    disable() {
      enabled = false;
      if (ctx && masterGain) {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.setTargetAtTime(0.0, ctx.currentTime, 0.16);
      }
    },
    get isEnabled() {
      return enabled;
    },
    update(pageT, velocity = 0) {
      if (!enabled || !ctx || ctx.state !== "running") {
        lastT = pageT;
        return;
      }

      // 1. Update Layer 1 6-Voice Chord Bed
      let cIdx = 0;
      for (let i = 0; i < CHORD_SCORE.length; i++) {
        if (pageT >= CHORD_SCORE[i].t) cIdx = i;
      }
      if (cIdx !== currentChordIdx) {
        currentChordIdx = cIdx;
        applyChord(cIdx);
      }
      const activeChord = CHORD_SCORE[cIdx];

      // 2. Drive Layer 2 5-Voice Generative Consonant Melody (reacts to progress & scroll speed!)
      const now = ctx.currentTime;
      const speedBoost = Math.min(1, Math.abs(velocity) / 4.0);
      const interval = Math.max(0.28, 0.92 - speedBoost * 0.52 - activeChord.tension * 0.18);
      if (now >= nextMelodyTime) {
        nextMelodyTime = now + interval;
        const scale = deriveConsonantScale(activeChord);
        const voices = ["tine", "bloom", "halo", "tine", "air", "sub"];
        const voice = voices[melodyStep % voices.length];
        const noteIdx = (melodyStep * 3 + cIdx * 2) % scale.length;
        const pan = Math.sin(melodyStep * 1.1) * 0.58;
        playGenerativeVoice(voice, scale[noteIdx], 0.72 + speedBoost * 0.35, pan);
        melodyStep++;
      }

      // 3. Fire Layer 3 Compound Foley Events when crossing timestamps
      if (lastT >= 0 && pageT > lastT && pageT - lastT < 2.8) {
        for (const m of FOLEY_MARKS) {
          if (m.t > lastT && m.t <= pageT) triggerFoley(m, activeChord);
        }
      }
      lastT = pageT;
    },
    destroy() {
      if (ctx && ctx.state !== "closed") ctx.close().catch(() => {});
    },
  };
}
