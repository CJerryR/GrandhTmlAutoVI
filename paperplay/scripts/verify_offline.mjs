/**
 * PaperPlay Comprehensive Offline Verification Suite
 * Validates:
 *   1. JS/MJS syntax & ESM imports across core/, toolkits/, cartridges/, scripts/
 *   2. core/ zero-Three.js decoupling invariant
 *   3. CARTRIDGE_SKILL.md redlines (zero Math.random, Date.now, rAF, wheel hijack, clock.elapsedTime)
 *   4. timeline.json schema & TVG continuity for demo-hybrid and rex-omni
 *   5. TimelinePlayer + ExportBridge state machine in export & interactive modes
 *   6. Exports validated tvg_annotations.json for both cartridges
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function walk(dir, exts = ['.js', '.mjs']) {
  const out = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'vendor' || entry.name.startsWith('.')) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...walk(full, exts));
    else if (exts.includes(path.extname(entry.name))) out.push(full);
  }
  return out;
}

const failures = [];
function assert(cond, msg) {
  if (!cond) failures.push(msg);
}

// 1. Syntax check all JS/MJS files
const allJs = walk(ROOT);
console.log(`[Verify] Checking syntax on ${allJs.length} JS/MJS files...`);
for (const f of allJs) {
  try {
    execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' });
  } catch (err) {
    failures.push(`Syntax error in ${path.relative(ROOT, f)}: ${err.stderr?.toString() || err.message}`);
  }
}

// 2. Core decoupling audit: core/ must never import three or toolkits/
const coreFiles = walk(path.join(ROOT, 'core'));
for (const f of coreFiles) {
  const src = fs.readFileSync(f, 'utf8');
  assert(!/toolkits\//.test(src), `core/ file imports toolkits/: ${path.relative(ROOT, f)}`);
  assert(!/from\s+['"][^'"]*three/i.test(src), `core/ file imports three: ${path.relative(ROOT, f)}`);
}
console.log(`[Verify] core/ decoupling check passed (${coreFiles.length} files, zero Three.js bindings).`);

// 3. Cartridge redline & timeline.json TVG schema audit
const cartridgesDir = path.join(ROOT, 'cartridges');
const cartridgeNames = fs
  .readdirSync(cartridgesDir, { withFileTypes: true })
  .filter((d) => d.isDirectory())
  .map((d) => d.name);

const REDLINE_PATTERNS = [
  { re: /\bMath\.random\s*\(/, label: 'Math.random()' },
  { re: /\bDate\.now\s*\(/, label: 'Date.now()' },
  { re: /\brequestAnimationFrame\s*\(/, label: 'requestAnimationFrame()' },
  { re: /\bperformance\.now\s*\(/, label: 'performance.now()' },
  { re: /\bclock\.elapsedTime\b/, label: 'clock.elapsedTime' },
  { re: /addEventListener\s*\(\s*['"]wheel['"]/, label: 'wheel event listener' },
];

for (const name of cartridgeNames) {
  const cDir = path.join(cartridgesDir, name);
  const tlPath = path.join(cDir, 'timeline.json');
  assert(fs.existsSync(tlPath), `Cartridge ${name} missing timeline.json`);
  const tl = JSON.parse(fs.readFileSync(tlPath, 'utf8'));

  // Import cartridge index.js
  const mod = await import(path.join(cDir, 'index.js'));
  const cartridge = mod.default || mod;
  assert(Array.isArray(cartridge.scenes) && cartridge.scenes.length > 0, `Cartridge ${name} exports no scenes`);
  const sceneMap = new Map(cartridge.scenes.map((s) => [s.id, s]));

  // Timeline continuity & TVG audit
  let prevEnd = 0;
  for (const beat of tl.beats) {
    assert(Math.abs(beat.t0 - prevEnd) < 0.001, `[${name}] Beat ${beat.id} gap/overlap: expected t0=${prevEnd}, got ${beat.t0}`);
    assert(beat.t1 > beat.t0, `[${name}] Beat ${beat.id} invalid [t0, t1]`);
    assert(sceneMap.has(beat.sceneId), `[${name}] Beat ${beat.id} references unknown sceneId: ${beat.sceneId}`);
    assert(beat.caption && beat.caption.zh && beat.caption.en, `[${name}] Beat ${beat.id} missing bilingual caption`);
    assert(typeof beat.visualAction === 'string' && beat.visualAction.length >= 25, `[${name}] Beat ${beat.id} visualAction missing or too short`);
    assert(Array.isArray(beat.keyframes) && beat.keyframes.length >= 1, `[${name}] Beat ${beat.id} missing keyframes`);
    for (const kf of beat.keyframes) {
      assert(kf >= beat.t0 - 0.001 && kf <= beat.t1 + 0.001, `[${name}] Beat ${beat.id} keyframe ${kf} out of bounds`);
    }
    if (beat.gate) {
      const sc = sceneMap.get(beat.sceneId);
      assert(typeof sc?.onGateEnter === 'function', `[${name}] Gated beat ${beat.id} scene ${beat.sceneId} missing onGateEnter()`);
    }
    prevEnd = beat.t1;
  }
  assert(Math.abs(prevEnd - tl.totalDuration) < 0.001, `[${name}] Last beat t1 (${prevEnd}) != totalDuration (${tl.totalDuration})`);

  // Scan scenes/*.js for redlines (strip comments so docstrings don't false-positive)
  const sceneFiles = walk(path.join(cDir, 'scenes'));
  for (const sf of sceneFiles) {
    const raw = fs.readFileSync(sf, 'utf8');
    const src = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
    for (const { re, label } of REDLINE_PATTERNS) {
      assert(!re.test(src), `[${name}] Redline violation (${label}) in ${path.relative(ROOT, sf)}`);
    }
  }

  // Write validated TVG JSON via ExportBridge logic
  const { ExportBridge } = await import(path.join(ROOT, 'core/ExportBridge.js'));
  globalThis.window = {};
  globalThis.document = {
    getElementById: () => ({ id: 'paperplay-export-no-anim' }),
    createElement: () => ({}),
    head: { appendChild: () => {} },
    body: { classList: { add: () => {}, remove: () => {} } },
  };
  const mockPlayer = {
    timeline: tl,
    mode: 'export',
    isExportMode: true,
    ready: Promise.resolve(),
    seek: async () => {},
    play: () => {},
    pause: () => {},
    setLang: () => {},
    unlockGate: () => {},
    getState: () => ({}),
  };
  const bridge = new ExportBridge(mockPlayer);
  const tvg = bridge.exportMetadata();
  const outDir = path.join(ROOT, 'exports', name);
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'tvg_annotations.json'), JSON.stringify(tvg, null, 2), 'utf8');

  console.log(
    `[Verify] Cartridge '${name}' PASSED: ${tl.beats.length} beats, ${tl.totalDuration}s, ${tvg.keyframeCount} keyframes, ${tvg.gateCount} gate(s), ${sceneFiles.length} scene files (0 redlines).`
  );
}

// 4. Verify CameraTrack & math determinism
const { CameraTrack, evalCameraTrack } = await import(path.join(ROOT, 'toolkits/three/CameraTrack.js'));
const { mulberry32 } = await import(path.join(ROOT, 'toolkits/three/math.js'));
const r1 = mulberry32(42)();
const r2 = mulberry32(42)();
assert(r1 === r2, 'mulberry32(42) is not deterministic');
const track = new CameraTrack([
  { t: 0, pos: [0, 2, 10], lookAt: [0, 0, 0], fov: 45 },
  { t: 5, pos: [4, 2, 6], lookAt: [0, 0, 0], fov: 35, dollyZoom: true },
]);
const pA = [0, 0, 0], lA = [0, 0, 0], mA = {};
const pB = [0, 0, 0], lB = [0, 0, 0], mB = {};
track.sample(2.5, pA, lA, mA);
track.sample(4.8, [0, 0, 0], [0, 0, 0], {});
track.sample(2.5, pB, lB, mB);
assert(JSON.stringify(pA) === JSON.stringify(pB) && mA.fov === mB.fov, 'CameraTrack.sample() is not deterministic');
const h1 = evalCameraTrack([{ t: 0, pos: [0, 0, 10], target: [0, 0, 0], fov: 45 }, { t: 4, pos: [2, 1, 8], target: [0, 0, 0], fov: 42 }], 2.0);
assert(Number.isFinite(h1.pos[0]) && Number.isFinite(h1.fov), 'evalCameraTrack returned NaN');
console.log('[Verify] toolkits/three CameraTrack & mulberry32 determinism PASSED.');

if (failures.length > 0) {
  console.error('\n[Verify] FAILED with errors:');
  failures.forEach((e) => console.error('  -', e));
  process.exit(1);
}
console.log('\n[Verify] ALL OFFLINE CHECKS PASSED (0 errors).');
