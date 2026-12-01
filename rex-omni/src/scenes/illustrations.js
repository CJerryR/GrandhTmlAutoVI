/**
 * Procedural High-Resolution (1024x640) Illustrated CanvasTextures for the Optical Drafting Desk.
 * PaperSkill-aligned: every shot operates on real, recognizable illustrated scenes — NOT abstract dots!
 */
import { CanvasTexture } from '../../vendor/three-and-postprocessing.js';

function makeCanvas(w = 1024, h = 640) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  // Subtle dark blueprint photo plate background
  ctx.fillStyle = '#111620';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = 'rgba(255,255,255,0.04)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= w; x += 64) {
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let y = 0; y <= h; y += 64) {
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }
  return { c, ctx };
}

function drawRulers(ctx, w = 1024, h = 640, accent = '#ff6a1a') {
  ctx.fillStyle = 'rgba(8, 10, 14, 0.88)';
  ctx.fillRect(0, 0, w, 28);
  ctx.fillRect(0, 0, 34, h);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(34, 28); ctx.lineTo(w, 28);
  ctx.moveTo(34, 28); ctx.lineTo(34, h);
  ctx.stroke();

  ctx.fillStyle = '#9aa6b8';
  ctx.font = '600 11px Menlo, monospace';
  for (let i = 0; i <= 10; i++) {
    const val = i === 10 ? 999 : i * 100;
    const x = 34 + (i / 10) * (w - 50);
    ctx.fillText(String(val), x - 8, 18);
    const y = 28 + (i / 10) * (h - 42);
    ctx.fillText(String(val), 4, y + 4);
  }
}

/** 1. Illustrated Fruit Table: 3 glossy red apples + 5 green apples */
export function makeAppleTableTexture() {
  const { c, ctx } = makeCanvas();
  // Wooden table surface
  const grad = ctx.createLinearGradient(0, 120, 0, 640);
  grad.addColorStop(0, '#1c2230');
  grad.addColorStop(1, '#12161f');
  ctx.fillStyle = grad;
  ctx.fillRect(40, 60, 944, 540);
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.strokeRect(40, 60, 944, 540);

  const apples = [
    { x: 185, y: 230, red: false },
    { x: 395, y: 215, red: true },
    { x: 615, y: 235, red: false },
    { x: 825, y: 220, red: false },
    { x: 215, y: 445, red: true },
    { x: 435, y: 455, red: false },
    { x: 650, y: 435, red: true },
    { x: 845, y: 455, red: false },
  ];

  apples.forEach((a) => {
    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(a.x, a.y + 52, 54, 16, 0, 0, Math.PI * 2); ctx.fill();
    // Apple body
    const rg = ctx.createRadialGradient(a.x - 16, a.y - 16, 8, a.x, a.y, 56);
    if (a.red) {
      rg.addColorStop(0, '#ff7a8a'); rg.addColorStop(0.55, '#e11d48'); rg.addColorStop(1, '#7f1d1d');
    } else {
      rg.addColorStop(0, '#86efac'); rg.addColorStop(0.55, '#16a34a'); rg.addColorStop(1, '#14532d');
    }
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(a.x, a.y, 50, 0, Math.PI * 2); ctx.fill();
    // Stem + leaf
    ctx.strokeStyle = '#92400e'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(a.x, a.y - 46); ctx.quadraticCurveTo(a.x + 6, a.y - 68, a.x + 14, a.y - 70); ctx.stroke();
    ctx.fillStyle = '#4ade80';
    ctx.beginPath(); ctx.ellipse(a.x + 18, a.y - 56, 15, 7, -0.4, 0, Math.PI * 2); ctx.fill();
  });

  drawRulers(ctx);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** 2. Illustrated Desktop / Street UI for Next Point Grammar (Pointing, Visual Prompt, Curved OCR, Runner) */
export function makeNextPointStageTexture(mode = 'point') {
  const { c, ctx } = makeCanvas();
  if (mode === 'point') {
    // Clean app UI mockup with buttons
    ctx.fillStyle = '#181e2c'; ctx.fillRect(80, 70, 864, 510);
    ctx.fillStyle = '#232c40'; ctx.fillRect(80, 70, 864, 48);
    // Toolbar buttons
    const btns = [
      { x: 160, y: 190, w: 180, h: 54, label: 'DEPLOY' },
      { x: 420, y: 310, w: 200, h: 58, label: 'SUBMIT' },
      { x: 700, y: 440, w: 170, h: 52, label: 'EXPORT' },
    ];
    btns.forEach((b) => {
      ctx.fillStyle = '#2a354d'; ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = '#475569'; ctx.lineWidth = 2; ctx.strokeRect(b.x, b.y, b.w, b.h);
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 20px Menlo, monospace';
      ctx.fillText(b.label, b.x + 42, b.y + 34);
    });
  } else if (mode === 'vp') {
    // 5 identical illustrated coffee cups on a shelf
    [180, 355, 530, 705, 860].forEach((x, idx) => {
      const y = idx % 2 === 0 ? 250 : 410;
      ctx.fillStyle = '#cbd5e1'; ctx.fillRect(x - 36, y - 42, 72, 84);
      ctx.strokeStyle = '#cbd5e1'; ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(x + 36, y, 22, -Math.PI * 0.5, Math.PI * 0.5); ctx.stroke();
      ctx.fillStyle = '#78350f'; ctx.fillRect(x - 30, y - 34, 60, 14);
    });
  } else if (mode === 'ocr') {
    // Curved neon cafe signboard
    ctx.save();
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.arc(512, 560, 360, Math.PI * 1.18, Math.PI * 1.82); ctx.stroke();
    ctx.fillStyle = '#e879f9'; ctx.font = '800 54px -apple-system, sans-serif';
    const word = 'OPEN CAFE';
    for (let i = 0; i < word.length; i++) {
      const ang = -0.52 + (i / (word.length - 1)) * 1.04;
      ctx.save();
      ctx.translate(512 + Math.sin(ang) * 320, 560 - Math.cos(ang) * 320);
      ctx.rotate(ang);
      ctx.fillText(word[i], -18, 0);
      ctx.restore();
    }
    ctx.restore();
  } else {
    // Illustrated silhouette of a running person
    ctx.fillStyle = '#1e293b';
    ctx.beginPath(); ctx.arc(512, 165, 42, 0, Math.PI * 2); ctx.fill(); // head
    ctx.strokeStyle = '#334155'; ctx.lineWidth = 34; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(512, 220); ctx.lineTo(512, 370); // torso
    ctx.moveTo(512, 240); ctx.lineTo(410, 300); ctx.lineTo(360, 370); // left arm
    ctx.moveTo(512, 240); ctx.lineTo(620, 290); ctx.lineTo(670, 240); // right arm
    ctx.moveTo(512, 370); ctx.lineTo(435, 470); ctx.lineTo(395, 560); // left leg
    ctx.moveTo(512, 370); ctx.lineTo(595, 465); ctx.lineTo(645, 555); // right leg
    ctx.stroke();
  }
  drawRulers(ctx);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** 3. Illustrated Data Engine Scenes: Lemons, Crowd Yellow Shirt, Curved Banana */
export function makeDataEngineTexture(engine = 'lemons') {
  const { c, ctx } = makeCanvas();
  if (engine === 'lemons') {
    // Cutting board with yellow & green lemons
    ctx.fillStyle = '#29221a'; ctx.fillRect(90, 90, 844, 460);
    const pts = [
      { x: 250, y: 240, g: true }, { x: 470, y: 230, g: false }, { x: 720, y: 245, g: false },
      { x: 310, y: 420, g: false }, { x: 560, y: 430, g: true }, { x: 780, y: 410, g: false },
    ];
    pts.forEach((p) => {
      ctx.fillStyle = p.g ? '#22c55e' : '#facc15';
      ctx.beginPath(); ctx.ellipse(p.x, p.y, 64, 42, 0.25, 0, Math.PI * 2); ctx.fill();
    });
  } else if (engine === 'referring') {
    // 5 people standing; #3 wears a bright yellow shirt!
    [200, 360, 520, 680, 840].forEach((x, idx) => {
      ctx.fillStyle = '#cbd5e1'; ctx.beginPath(); ctx.arc(x, 210, 32, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = idx === 2 ? '#facc15' : '#334155';
      ctx.fillRect(x - 42, 250, 84, 150);
      ctx.fillStyle = '#1e293b'; ctx.fillRect(x - 32, 400, 26, 130); ctx.fillRect(x + 6, 400, 26, 130);
    });
  } else {
    // Curved banana where axis-aligned box center falls OUTSIDE the banana!
    ctx.strokeStyle = '#facc15'; ctx.lineWidth = 54; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(260, 440);
    ctx.quadraticCurveTo(360, 150, 740, 220);
    ctx.stroke();
    ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(270, 430);
    ctx.quadraticCurveTo(365, 165, 725, 225);
    ctx.stroke();
  }
  drawRulers(ctx, 1024, 640, engine === 'lemons' ? '#ff6a1a' : engine === 'referring' ? '#00e5ff' : '#22c55e');
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/** 4. Crowded 60-Car Aerial Parking Lot (VisDrone / Dense200) */
export function makeParkingLotTexture() {
  const { c, ctx } = makeCanvas();
  // Asphalt lot + lane markings
  ctx.fillStyle = '#181c24'; ctx.fillRect(36, 30, 986, 608);
  ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2;
  for (let r = 0; r < 5; r++) {
    const y = 105 + r * 108;
    ctx.beginPath(); ctx.moveTo(60, y); ctx.lineTo(960, y); ctx.stroke();
  }
  // 60 tiny cars (10 cols x 6 rows)
  const palette = ['#64748b', '#94a3b8', '#475569', '#cbd5e1', '#e2e8f0', '#3b82f6', '#ef4444'];
  for (let row = 0; row < 6; row++) {
    for (let col = 0; col < 10; col++) {
      const x = 92 + col * 88 + ((row * 7 + col * 13) % 9 - 4);
      const y = 78 + row * 94 + ((row * 11 + col * 5) % 7 - 3);
      ctx.fillStyle = palette[(row * 10 + col) % palette.length];
      ctx.fillRect(x - 22, y - 12, 44, 24);
      // Windshield
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(x - 8, y - 9, 16, 18);
    }
  }
  drawRulers(ctx, 1024, 640, '#ff2a4b');
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}
