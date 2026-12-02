/**
 * MathCurve2DScene — Pure Canvas 2D + SVG mathematical derivation scene (ZERO Three.js).
 * Verifies PaperPlay core/ is 100% decoupled from Three.js.
 */
import {
  createCanvas2D,
  drawCurve,
  drawGrid,
  drawPillLabel,
  easeOutCubic,
  lerp,
  mapRange,
  smoothstep,
} from '../../../toolkits/canvas2d/index.js';

function baselineReward(u) {
  return 0.24 + 0.28 * (1 - Math.exp(-3.6 * u));
}

function alignedReward(u) {
  return 0.26 + 0.68 * (1 - Math.exp(-4.2 * u)) + 0.018 * Math.sin(u * Math.PI * 3) * (1 - u);
}

export default {
  id: 'loss_curve_2d',

  mount(container) {
    this._container = container;
    container.style.background = 'radial-gradient(circle at 50% 35%, #11192c 0%, #070a12 72%)';

    this._c2d = createCanvas2D(container);

    // Lightweight declarative SVG formula badge (zero CSS transitions)
    const svgNS = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 1280 720');
    svg.style.position = 'absolute';
    svg.style.inset = '0';
    svg.style.pointerEvents = 'none';
    svg.innerHTML = `
      <g id="pp-math-badge" transform="translate(185, 118)">
        <rect x="0" y="0" width="340" height="72" rx="14" fill="rgba(15,23,42,0.82)" stroke="rgba(56,189,248,0.35)" stroke-width="1.2" />
        <text x="20" y="29" fill="#94a3b8" font-size="12" font-family="ui-monospace, Menlo, monospace">GRPO OBJECTIVE (SVG OVERLAY)</text>
        <text x="20" y="54" fill="#e0f2fe" font-size="16" font-weight="600" font-family="ui-monospace, Menlo, monospace">J(θ) = E[R(y)] − β·KL(π‖π_ref)</text>
      </g>
    `;
    container.appendChild(svg);
    this._svg = svg;
    this._badgeGroup = svg.querySelector('#pp-math-badge');
  },

  resize() {
    this._c2d?.resize();
  },

  update(localP, _globalT, ctx) {
    const { ctx: g } = this._c2d;
    const { width, height } = this._c2d.getSize();
    g.clearRect(0, 0, width, height);

    const padX = Math.max(96, width * 0.12);
    const padTop = Math.max(110, height * 0.18);
    const padBot = Math.max(130, height * 0.22);
    const rect = {
      x: padX,
      y: padTop,
      w: Math.max(200, width - padX * 2),
      h: Math.max(160, height - padTop - padBot),
    };

    // Grid & axes
    drawGrid(g, rect, { cols: 8, rows: 5, color: 'rgba(148,163,184,0.14)' });

    g.save();
    g.strokeStyle = 'rgba(226,232,240,0.45)';
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(rect.x, rect.y);
    g.lineTo(rect.x, rect.y + rect.h);
    g.lineTo(rect.x + rect.w, rect.y + rect.h);
    g.stroke();

    // Axis ticks
    g.fillStyle = 'rgba(148,163,184,0.85)';
    g.font = '500 12px ui-monospace, Menlo, monospace';
    g.textAlign = 'right';
    g.textBaseline = 'middle';
    for (let i = 0; i <= 5; i++) {
      const val = (i * 0.2).toFixed(1);
      const y = rect.y + rect.h - (rect.h * i) / 5;
      g.fillText(val, rect.x - 12, y);
    }
    g.textAlign = 'center';
    g.textBaseline = 'top';
    for (let i = 0; i <= 4; i++) {
      const step = `${i * 250}`;
      const x = rect.x + (rect.w * i) / 4;
      g.fillText(step, x, rect.y + rect.h + 12);
    }
    g.restore();

    // Sample deterministic curves
    const samples = 96;
    const basePts = [];
    const alignedPts = [];
    for (let i = 0; i <= samples; i++) {
      const u = i / samples;
      const x = rect.x + u * rect.w;
      basePts.push({ x, y: mapRange(baselineReward(u), 0, 1, rect.y + rect.h, rect.y) });
      alignedPts.push({ x, y: mapRange(alignedReward(u), 0, 1, rect.y + rect.h, rect.y) });
    }

    const sweepP = easeOutCubic(smoothstep(0.05, 0.82, localP));

    // Shaded emerald gain area between curves
    if (sweepP > 0.02) {
      const count = Math.max(2, Math.floor(sweepP * samples));
      g.save();
      g.beginPath();
      g.moveTo(alignedPts[0].x, alignedPts[0].y);
      for (let i = 1; i <= count; i++) g.lineTo(alignedPts[i].x, alignedPts[i].y);
      for (let i = count; i >= 0; i--) g.lineTo(basePts[i].x, basePts[i].y);
      g.closePath();
      const grad = g.createLinearGradient(0, rect.y, 0, rect.y + rect.h);
      grad.addColorStop(0, 'rgba(52, 211, 153, 0.26)');
      grad.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
      g.fillStyle = grad;
      g.fill();
      g.restore();
    }

    // Draw baseline (coral) and aligned (cyan) curves
    drawCurve(g, basePts, { color: '#fb7185', lineWidth: 2.4, progress: sweepP });
    drawCurve(g, alignedPts, {
      color: '#38bdf8',
      lineWidth: 3.4,
      progress: sweepP,
      glow: 'rgba(56, 189, 248, 0.65)',
    });

    // Moving tangent marker & value pill
    const headIdx = Math.min(samples, Math.max(0, Math.round(sweepP * samples)));
    const head = alignedPts[headIdx];
    const baseHead = basePts[headIdx];
    const curVal = alignedReward(headIdx / samples);

    if (sweepP > 0.02) {
      g.save();
      g.beginPath();
      g.arc(head.x, head.y, 6.5, 0, Math.PI * 2);
      g.fillStyle = '#e0f2fe';
      g.fill();
      g.lineWidth = 2.5;
      g.strokeStyle = '#38bdf8';
      g.stroke();
      g.restore();

      drawPillLabel(g, head.x, head.y - 26, `R = ${curVal.toFixed(2)}`, {
        border: 'rgba(56,189,248,0.65)',
        color: '#e0f2fe',
      });
    }

    // Animate SVG badge opacity purely from localP (zero CSS transition)
    const badgeOpacity = smoothstep(0.0, 0.25, localP);
    this._badgeGroup.setAttribute('opacity', badgeOpacity.toFixed(3));
    const badgeY = lerp(136, 118, easeOutCubic(badgeOpacity));
    this._badgeGroup.setAttribute('transform', `translate(185, ${badgeY.toFixed(1)})`);

    // 2D annotations via core AnnotationOverlay
    ctx.setAnchors([
      {
        id: 'aligned',
        x: head.x,
        y: head.y + 28,
        label: ctx.lang === 'zh' ? '对齐策略 (GRPO)' : 'Aligned Policy (GRPO)',
        sublabel: `+${((curVal - baselineReward(headIdx / samples)) * 100).toFixed(0)}%`,
        color: '#34d399',
        opacity: smoothstep(0.2, 0.45, localP),
      },
      {
        id: 'baseline',
        x: baseHead.x,
        y: baseHead.y + 24,
        label: ctx.lang === 'zh' ? 'SFT 基线' : 'SFT Baseline',
        sublabel: baselineReward(headIdx / samples).toFixed(2),
        color: '#fb7185',
        opacity: smoothstep(0.25, 0.5, localP),
      },
    ]);
  },

  unmount() {
    this._c2d?.dispose();
    this._c2d = null;
    this._svg?.remove();
    this._svg = null;
    if (this._container) this._container.style.background = '';
  },
};
