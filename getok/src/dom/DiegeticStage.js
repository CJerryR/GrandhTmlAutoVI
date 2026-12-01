import { clamp, lerp, timeProgress, timeEnvelope, easeOutCubic } from '../math.js';

/**
 * MotionHarness-Inspired Diegetic DOM Computation Stage (Acts 01 & 02):
 * - Act 01 (0-13.5s):
 *   1) Types the real multimodal prompt ("To MLLM: 请精准分割图中的这辆自行车")
 *   2) Streams 36 1D text coordinate token boxes with live 0.98^k validity counter
 *   3) At 7.5s, digit "1" in "124" scrambles through hex/katakana and flips crimson to "7" (Δx = +600px)
 * - Act 02 (13.5-25.0s):
 *   1) Vocabulary Expansion: V_LLM + 1,024 <grid_i,j> + 10 <OFF/DELETE>
 *   2) MotionHarness-style 16-dim Embedding Heatmap Lookup (E[<grid_i,j>] ∈ ℝ^4096) with signed floats
 *   3) Shatters into 3D optical lattice particles at 21.5s!
 */

const SCRAMBLE = '0123456789ABCDEFXZ$#%&*+=<>ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿ';
const hashNoise = (a, b, c) => {
  const r = Math.sin(a * 12.9898 + b * 78.233 + c * 37.719) * 43758.5453;
  return r - Math.floor(r);
};

const EMBED_TOKENS = [
  { tok: '<grid_09,18>', id: '151652', hot: false },
  { tok: '<grid_15,16>', id: '151844', hot: false },
  { tok: '<grid_25,16>', id: '152164', hot: true },
  { tok: '<OFF_-1,+1>', id: '152679', hot: true },
  { tok: '<DELETE>', id: '152684', hot: true },
];

const COORD_36 = [
  '(', '1', '2', '4', ',', '1', '4', '3', ')', '[', '5', '1',
  '2', ',', '6', '0', '8', ']', '(', '3', '1', '0', ',', '4',
  '1', '2', ')', '[', '5', '8', '0', ',', '7', '0', '2', ']',
];

function heatColor(val, hot) {
  if (val >= 0) {
    return hot
      ? `rgba(255,106,26,${(0.18 + 0.78 * val).toFixed(2)})`
      : `rgba(56,189,248,${(0.16 + 0.78 * val).toFixed(2)})`;
  }
  return `rgba(100,116,139,${(0.14 + 0.55 * -val).toFixed(2)})`;
}

export function createDiegeticStage(rootEl) {
  // === Layer A: Act 01 Prompt + 36-Token 1D Failure Stage ===
  const act1El = document.createElement('div');
  act1El.className = 'dg-layer dg-act1';
  act1El.innerHTML = `
    <div class="dg-prompt-wrap">
      <div class="dg-to-agent">To MLLM：</div>
      <div class="dg-prompt-text" id="dg-prompt-text"></div>
    </div>
    <div class="dg-seq-wrap" id="dg-seq-wrap">
      <div class="dg-seq-head">
        <span class="dg-tag-red">1D TEXT COORDINATES · 36 TOKENS</span>
        <span class="dg-prob-live" id="dg-prob-live">P(valid) = 98.0%</span>
      </div>
      <div class="dg-seq-grid" id="dg-seq-grid"></div>
      <div class="dg-flip-callout" id="dg-flip-callout">CROSS-ENTROPY: 1 TOKEN ERROR &nbsp;→&nbsp; 2D JUMP: <b>+600px</b></div>
    </div>
  `;
  rootEl.appendChild(act1El);

  const promptTextEl = act1El.querySelector('#dg-prompt-text');
  const seqWrapEl = act1El.querySelector('#dg-seq-wrap');
  const seqGridEl = act1El.querySelector('#dg-seq-grid');
  const probLiveEl = act1El.querySelector('#dg-prob-live');
  const flipCalloutEl = act1El.querySelector('#dg-flip-callout');

  const coordCells = COORD_36.map((ch, idx) => {
    const el = document.createElement('span');
    el.className = 'dg-tbox';
    el.textContent = ch;
    if (idx === 1) el.dataset.flipTarget = '1';
    seqGridEl.appendChild(el);
    return el;
  });

  // === Layer B: Act 02 MotionHarness-Style Vocabulary & 16-Dim Embedding Lookup ===
  const act2El = document.createElement('div');
  act2El.className = 'dg-layer dg-act2';
  act2El.innerHTML = `
    <div class="dg-embed-head">
      <b>GETOK SPATIAL VOCABULARY · EMBEDDING LOOKUP</b>
      <span>token_id → E[token_id] ∈ ℝ⁴⁰⁹⁶ · +1,024 &lt;grid&gt; + 10 &lt;OFF/DELETE&gt; (16 dims shown)</span>
    </div>
    <div class="dg-embed-rows" id="dg-embed-rows"></div>
  `;
  rootEl.appendChild(act2El);

  const embedRowsEl = act2El.querySelector('#dg-embed-rows');
  const embedRows = EMBED_TOKENS.map((item, rIdx) => {
    const row = document.createElement('div');
    row.className = `dg-erow${item.hot ? ' hot' : ''}`;
    const chip = document.createElement('span');
    chip.className = 'dg-echip';
    chip.textContent = item.tok;
    const idEl = document.createElement('span');
    idEl.className = 'dg-eid';
    idEl.textContent = `#${item.id}`;
    const arr = document.createElement('span');
    arr.className = 'dg-earr';
    arr.textContent = '→';
    const vec = document.createElement('div');
    vec.className = 'dg-evec';
    const cells = [];
    for (let d = 0; d < 16; d++) {
      const val = (hashNoise(rIdx + 3, d + 7, 19) * 2 - 1) * 0.92;
      const cell = document.createElement('i');
      cell.textContent = (val < 0 ? '−' : '+') + Math.abs(val).toFixed(2).slice(1);
      cell.style.background = heatColor(val, item.hot);
      cell.style.color = val > 0.45 ? 'rgba(8,10,14,0.9)' : 'rgba(236,240,248,0.85)';
      vec.appendChild(cell);
      cells.push(cell);
    }
    row.append(chip, idEl, arr, vec);
    embedRowsEl.appendChild(row);
    return { row, chip, idEl, cells, item };
  });

  // === Layer C: Diegetic Floating Live Metric Banner (Act 05/06/08/12) ===
  const badgeEl = document.createElement('div');
  badgeEl.className = 'dg-live-badge';
  rootEl.appendChild(badgeEl);

  function update(t, locale) {
    // 1) Act 01 Prompt + 36-Token 1D Failure (0.0 - 13.5s)
    const env1 = timeEnvelope(t, 0.0, 0.5, 12.8, 13.6);
    act1El.style.opacity = env1.toFixed(3);
    act1El.style.display = env1 > 0.005 ? 'flex' : 'none';

    if (env1 > 0.005) {
      const promptStr = locale === 'zh-CN'
        ? '请精准分割图中的这辆自行车'
        : 'Segment the bicycle in this 840×840 frame';
      const typed = Math.floor(clamp(timeProgress(t, 0.2, 2.6)) * promptStr.length);
      promptTextEl.textContent = promptStr.slice(0, typed) + (t < 3.4 ? '▌' : '');

      const seqIn = timeEnvelope(t, 3.2, 3.8, 12.8, 13.6);
      seqWrapEl.style.opacity = seqIn.toFixed(3);

      const shownCount = Math.floor(timeProgress(t, 3.4, 7.2) * 36);
      const validP = Math.pow(0.98, Math.max(1, shownCount)) * 100;
      probLiveEl.textContent = `0.98^${Math.max(1, shownCount)} = ${validP.toFixed(1)}%`;

      const scramblePhase = t >= 7.1 && t < 7.65;
      const flipped = t >= 7.65;
      const tick = Math.floor(t * 28);

      coordCells.forEach((el, idx) => {
        const vis = idx < shownCount;
        el.style.opacity = vis ? '1' : '0.08';
        if (idx === 1) {
          if (scramblePhase) {
            el.textContent = SCRAMBLE[Math.floor(hashNoise(idx, tick, 9) * SCRAMBLE.length)];
            el.className = 'dg-tbox flip';
          } else if (flipped) {
            el.textContent = '7';
            el.className = 'dg-tbox flip';
          } else {
            el.textContent = '1';
            el.className = 'dg-tbox';
          }
        } else {
          el.className = idx > 22 && vis ? 'dg-tbox warn' : 'dg-tbox';
        }
      });

      flipCalloutEl.style.opacity = timeEnvelope(t, 7.6, 8.1, 12.8, 13.5).toFixed(3);
    }

    // 2) Act 02 Embedding Lookup Matrix -> Shatter into 3D Lattice (17.0 - 24.4s)
    const env2 = timeEnvelope(t, 17.0, 17.8, 22.4, 24.0);
    act2El.style.opacity = env2.toFixed(3);
    act2El.style.display = env2 > 0.005 ? 'flex' : 'none';

    if (env2 > 0.005) {
      const revealP = timeProgress(t, 17.4, 21.2);
      const shatterP = easeOutCubic(timeProgress(t, 21.5, 23.8));
      embedRows.forEach(({ row, cells }, rIdx) => {
        const rIn = clamp(revealP * 1.4 - rIdx * 0.14);
        const dy = lerp(0, -45 - rIdx * 18, shatterP);
        const sc = lerp(1, 0.72, shatterP);
        row.style.opacity = (rIn * (1 - shatterP)).toFixed(3);
        row.style.transform = `translate3d(0,${dy.toFixed(1)}px,0) scale(${sc.toFixed(2)})`;
        cells.forEach((c, d) => {
          c.style.opacity = clamp(rIn * 18 - d).toFixed(2);
        });
      });
    }

    // 3) Diegetic Live Quantitative Telemetry Badge for Key Visual Moments
    let badgeHtml = '';
    let badgeOp = 0;
    if (t >= 25.0 && t < 29.5) {
      badgeOp = timeEnvelope(t, 25.0, 25.4, 29.0, 29.5);
      if (t < 26.6) badgeHtml = '<span class="dg-b-warn">PADDING · 85.9</span> · gray borders waste active pixels';
      else if (t < 28.0) badgeHtml = '<span class="dg-b-red">CENTER CROP · 86.2</span> · slices peripheral wheels';
      else badgeHtml = '<span class="dg-b-green">SIMPLE RESIZE · 87.4</span> · preserves full 2D geometry';
    } else if (t >= 38.0 && t < 51.0) {
      badgeOp = timeEnvelope(t, 38.2, 38.8, 50.4, 51.0);
      const tok = lerp(1.0, 8.7, timeProgress(t, 46.4, 50.2)).toFixed(1);
      badgeHtml = `<span class="dg-b-cyan">GREEDY MASK→TOKEN</span> · ${tok} tok/mask <i>(vs 14.6 at 64×64)</i>`;
    } else if (t >= 55.0 && t < 59.6) {
      badgeOp = timeEnvelope(t, 55.0, 55.4, 59.0, 59.6);
      badgeHtml = '<span class="dg-b-red">64×64 VOCAB OVERLOAD</span> · 4,096 slots (+3,072 overhead)';
    } else if (t >= 62.0 && t < 84.8) {
      badgeOp = timeEnvelope(t, 62.2, 62.8, 84.0, 84.8);
      if (t < 69.5) {
        badgeHtml = '<span class="dg-b-red">ROUND 1 PROPOSE</span> · 8 coarse anchors · Mask IoU <b>0.64</b>';
      } else if (t < 78.0) {
        const curIoU = lerp(0.64, 0.94, timeProgress(t, 69.8, 77.5)).toFixed(2);
        badgeHtml = `<span class="dg-b-cyan">ROUND 2 REFINE</span> · &lt;OFF&gt; + &lt;DELETE&gt; · Mask IoU <b>${curIoU}</b>`;
      } else {
        badgeHtml = '<span class="dg-b-green">32² + 10 → 64² PRECISION</span> · Saved <b>3,072</b> vocab slots · REC 72.6 · RES 68.2';
      }
    } else if (t >= 96.0 && t < 113.0) {
      badgeOp = timeEnvelope(t, 96.4, 97.0, 112.2, 113.0);
      if (t < 100.3) badgeHtml = '<span class="dg-b-red">1D TEXT ACTION SPACE</span> · discontinuous cliffs';
      else {
        const resVal = lerp(68.2, 72.7, timeProgress(t, 104.0, 110.5)).toFixed(1);
        badgeHtml = `<span class="dg-b-green">2D GETOK GRPO (G=8, 200 STEPS)</span> · RES Avg <b>${resVal}</b> (+4.5%)`;
      }
    } else if (t >= 143.5 && t < 153.5) {
      badgeOp = timeEnvelope(t, 143.8, 144.4, 152.8, 153.5);
      badgeHtml = t < 148.5
        ? '<span class="dg-b-cyan">DECOUPLED DECODER</span> · SAM (frozen)'
        : '<span class="dg-b-green">HOT-SWAP SAM → SAM2</span> · <b>+0.8% cIoU</b> · Zero Retraining';
    }

    badgeEl.style.opacity = badgeOp.toFixed(3);
    if (badgeHtml && badgeEl.innerHTML !== badgeHtml) badgeEl.innerHTML = badgeHtml;
  }

  return { update };
}
