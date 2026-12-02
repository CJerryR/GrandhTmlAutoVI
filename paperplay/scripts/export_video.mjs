/**
 * PaperPlay Headless Code2Video & TVG Dataset Export Script
 *
 * Usage:
 *   node scripts/export_video.mjs --cartridge demo-hybrid [--fps 30] [--width 1280] [--height 720] [--max-frames 20] [--mp4] [--verify-determinism]
 *
 * Features:
 *   1. Starts an ephemeral local HTTP server for paperplay/ (with automatic in-memory Playwright route fallback if TCP listen is restricted)
 *   2. Launches headless Chromium via Playwright on /?cartridge=<name>&export=1
 *   3. Verifies export-mode invariants (no HUD, transition kill-switch injected, zero console errors)
 *   4. Extracts and validates TVG JSON via window.__PLAYER__.exportMetadata()
 *   5. Verifies pixel-identical determinism across non-sequential jumps (0 -> tA -> tB -> 0 -> tA)
 *   6. Steps through frames deterministically via `await window.__PLAYER__.seek(t)` and saves PNGs (plus optional MP4 via ffmpeg)
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { startStaticServer, ROOT_DIR } from './serve.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Auto-detect project-local Playwright browsers cache
const localBrowsers = path.join(ROOT_DIR, '.playwright-browsers');
if (!process.env.PLAYWRIGHT_BROWSERS_PATH && fs.existsSync(localBrowsers)) {
  process.env.PLAYWRIGHT_BROWSERS_PATH = localBrowsers;
}

const { chromium } = await import('playwright');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
};

function parseArgs(argv) {
  const args = {
    cartridge: 'demo-hybrid',
    fps: 30,
    width: 1280,
    height: 720,
    out: null,
    maxFrames: null,
    mp4: false,
    cc: false,
    verifyDeterminism: true,
    timestamps: null,
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k === '--cartridge') args.cartridge = argv[++i];
    else if (k === '--fps') args.fps = Number(argv[++i]);
    else if (k === '--width') args.width = Number(argv[++i]);
    else if (k === '--height') args.height = Number(argv[++i]);
    else if (k === '--out') args.out = argv[++i];
    else if (k === '--max-frames') args.maxFrames = Number(argv[++i]);
    else if (k === '--timestamps') args.timestamps = argv[++i].split(',').map(Number);
    else if (k === '--mp4') args.mp4 = true;
    else if (k === '--cc') args.cc = true;
    else if (k === '--no-determinism') args.verifyDeterminism = false;
  }
  if (!args.out) {
    args.out = path.join(ROOT_DIR, 'exports', args.cartridge);
  }
  return args;
}

function validateTvgMetadata(meta) {
  const errors = [];
  if (!meta || meta.schemaVersion !== 'paperplay.tvg.v1') {
    errors.push('Invalid or missing schemaVersion');
  }
  if (!Array.isArray(meta.annotations) || meta.annotations.length === 0) {
    errors.push('annotations array is empty');
    return errors;
  }
  let prevEnd = 0;
  meta.annotations.forEach((a, idx) => {
    if (Math.abs(a.t0 - prevEnd) > 0.001) {
      errors.push(`Beat ${a.beatId} (idx ${idx}) gap/overlap: expected t0=${prevEnd}, got ${a.t0}`);
    }
    if (a.t1 <= a.t0) {
      errors.push(`Beat ${a.beatId} invalid interval [${a.t0}, ${a.t1}]`);
    }
    if (!a.visualAction || a.visualAction.trim().length < 15) {
      errors.push(`Beat ${a.beatId} missing or too-short visualAction`);
    }
    if (!Array.isArray(a.keyframes) || a.keyframes.length === 0) {
      errors.push(`Beat ${a.beatId} has no keyframes`);
    } else {
      a.keyframes.forEach((kf) => {
        if (kf < a.t0 - 0.001 || kf > a.t1 + 0.001) {
          errors.push(`Beat ${a.beatId} keyframe ${kf} out of bounds [${a.t0}, ${a.t1}]`);
        }
      });
    }
    prevEnd = a.t1;
  });
  if (Math.abs(prevEnd - meta.totalDuration) > 0.001) {
    errors.push(`Last beat t1 (${prevEnd}) != totalDuration (${meta.totalDuration})`);
  }
  return errors;
}

function sha256(buf) {
  return crypto.createHash('sha256').update(buf).digest('hex');
}

async function main() {
  const args = parseArgs(process.argv);
  const framesDir = path.join(args.out, 'frames');
  fs.mkdirSync(framesDir, { recursive: true });

  let srv = null;
  let baseUrl = 'http://paperplay.local';
  try {
    srv = await startStaticServer({ port: 0 });
    baseUrl = srv.url;
  } catch (err) {
    if (err && err.code === 'EPERM') {
      console.log('[PaperPlay Export] Localhost bind restricted; using virtual route server (http://paperplay.local)');
    } else {
      throw err;
    }
  }

  const pageErrors = [];
  const consoleErrors = [];

  let browser;
  try {
    const baseArgs = [
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
      '--ignore-gpu-blocklist',
    ];
    try {
      browser = await chromium.launch({ headless: true, args: baseArgs });
    } catch (launchErr) {
      if (String(launchErr?.message || '').includes('MachPortRendezvousServer') || String(launchErr?.message || '').includes('Permission denied')) {
        console.log('[PaperPlay Export] Sandbox Mach-port restriction detected; launching Chromium in --single-process mode');
        browser = await chromium.launch({
          headless: true,
          args: [...baseArgs, '--single-process', '--no-sandbox', '--no-zygote'],
        });
      } else {
        throw launchErr;
      }
    }

    const context = await browser.newContext({
      viewport: { width: args.width, height: args.height },
      deviceScaleFactor: 1,
    });

    if (!srv) {
      await context.route('http://paperplay.local/**', async (route) => {
        const u = new URL(route.request().url());
        const reqPath = u.pathname === '/' ? '/index.html' : u.pathname;
        const safePath = path.normalize(reqPath).replace(/^(\.\.[/\\])+/, '');
        const fullPath = path.join(ROOT_DIR, safePath);
        if (!fullPath.startsWith(ROOT_DIR) || !fs.existsSync(fullPath) || !fs.statSync(fullPath).isFile()) {
          await route.fulfill({ status: 404, body: `Not Found: ${safePath}` });
          return;
        }
        const ext = path.extname(fullPath).toLowerCase();
        await route.fulfill({
          status: 200,
          contentType: MIME_TYPES[ext] || 'application/octet-stream',
          body: fs.readFileSync(fullPath),
        });
      });
    }

    const page = await context.newPage();

    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });

    const targetUrl = `${baseUrl}/?cartridge=${encodeURIComponent(args.cartridge)}&export=1${args.cc ? '&cc=1' : ''}`;
    console.log(`[PaperPlay Export] Loading ${targetUrl}`);
    await page.goto(targetUrl, { waitUntil: 'load' });
    await page.waitForFunction(() => Boolean(window.__PLAYER__ && window.__PLAYER__.ready), { timeout: 20000 });
    await page.evaluate(() => window.__PLAYER__.ready);

    // 1. Check ?export=1 invariants
    const invariants = await page.evaluate(() => ({
      mode: window.__PLAYER__.mode,
      hasNoAnimStyle: Boolean(document.getElementById('paperplay-export-no-anim')),
      hudChildren: document.getElementById('hud')?.children.length ?? -1,
    }));
    console.log('[PaperPlay Export] Invariants:', JSON.stringify(invariants));
    if (invariants.mode !== 'export' || !invariants.hasNoAnimStyle || invariants.hudChildren !== 0) {
      throw new Error(`Export mode invariant failed: ${JSON.stringify(invariants)}`);
    }

    // 2. Export & validate TVG JSON
    const tvgMeta = await page.evaluate(() => window.__PLAYER__.exportMetadata());
    const tvgErrors = validateTvgMetadata(tvgMeta);
    const tvgPath = path.join(args.out, 'tvg_annotations.json');
    fs.writeFileSync(tvgPath, JSON.stringify(tvgMeta, null, 2), 'utf8');
    console.log(
      `[PaperPlay Export] TVG JSON saved -> ${tvgPath} (${tvgMeta.beatCount} beats, ${tvgMeta.keyframeCount} keyframes, ${tvgMeta.gateCount} gates)`
    );
    if (tvgErrors.length > 0) {
      throw new Error(`TVG validation failed:\n  - ${tvgErrors.join('\n  - ')}`);
    }

    // 3. Pixel-determinism check across non-sequential jumps
    if (args.verifyDeterminism) {
      const tA = Number((tvgMeta.totalDuration * 0.42).toFixed(3));
      const tB = Number((tvgMeta.totalDuration * 0.85).toFixed(3));

      await page.evaluate((t) => window.__PLAYER__.seek(t), tA);
      const buf1 = await page.screenshot({ type: 'png' });

      await page.evaluate((t) => window.__PLAYER__.seek(t), tB);
      await page.evaluate(() => window.__PLAYER__.seek(0));
      await page.evaluate((t) => window.__PLAYER__.seek(t), tA);
      const buf2 = await page.screenshot({ type: 'png' });

      const h1 = sha256(buf1);
      const h2 = sha256(buf2);
      if (h1 !== h2) {
        throw new Error(`Determinism check FAILED at t=${tA}s: ${h1} !== ${h2}`);
      }
      console.log(`[PaperPlay Export] Pixel determinism PASSED at t=${tA}s (sha256=${h1.slice(0, 16)}...)`);
    }

    // 4. Frame capture loop
    let sampleTimes;
    if (args.timestamps && args.timestamps.length > 0) {
      sampleTimes = args.timestamps;
    } else {
      const totalFrames = Math.max(1, Math.ceil(tvgMeta.totalDuration * args.fps));
      const count = args.maxFrames ? Math.min(totalFrames, args.maxFrames) : totalFrames;
      sampleTimes = [];
      for (let i = 0; i < count; i++) {
        sampleTimes.push(Math.min(tvgMeta.totalDuration, i / args.fps));
      }
    }

    console.log(`[PaperPlay Export] Capturing ${sampleTimes.length} frames...`);
    for (let i = 0; i < sampleTimes.length; i++) {
      const t = sampleTimes[i];
      await page.evaluate((sec) => window.__PLAYER__.seek(sec), t);
      const fname = `frame_${String(i + 1).padStart(6, '0')}.png`;
      await page.screenshot({ path: path.join(framesDir, fname), type: 'png' });
    }
    console.log(`[PaperPlay Export] Saved ${sampleTimes.length} PNG frames to ${framesDir}`);

    // 5. Optional MP4 mux via ffmpeg
    if (args.mp4 && !args.timestamps) {
      const mp4Path = path.join(args.out, `${args.cartridge}.mp4`);
      execFileSync(
        'ffmpeg',
        [
          '-y',
          '-framerate',
          String(args.fps),
          '-i',
          path.join(framesDir, 'frame_%06d.png'),
          '-c:v',
          'libx264',
          '-pix_fmt',
          'yuv420p',
          '-crf',
          '16',
          mp4Path,
        ],
        { stdio: 'pipe' }
      );
      console.log(`[PaperPlay Export] MP4 muxed -> ${mp4Path}`);
    }

    if (pageErrors.length > 0 || consoleErrors.length > 0) {
      throw new Error(
        `Runtime errors detected:\n  pageErrors: ${JSON.stringify(pageErrors)}\n  consoleErrors: ${JSON.stringify(consoleErrors)}`
      );
    }

    console.log('[PaperPlay Export] ALL CHECKS PASSED.');
  } finally {
    if (browser) await browser.close();
    if (srv) await srv.close();
  }
}

main().catch((err) => {
  console.error('[PaperPlay Export] FAILED:', err);
  process.exit(1);
});
