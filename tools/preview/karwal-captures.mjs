// Fixed-camera visual regression harness for actual production game builds.
// Run: CHROMIUM_PATH=/usr/bin/chromium CAPTURE_DIR=/tmp/karwal-captures node tools/preview/karwal-captures.mjs
// The optional system browser override avoids installing a second Chromium.
import { chromium } from 'playwright';
import { serve } from './play.mjs';
import path from 'node:path';
import { mkdir, writeFile } from 'node:fs/promises';

const dir = path.resolve(process.env.CAPTURE_DIR ?? 'tests/browser/output/karwal');
await mkdir(dir, { recursive: true });
const q = process.env.CAPTURE_QUALITY ?? 'medium';
const v = (x, y, z) => ({ x, y, z });
const shots = [
  { key: 'plaza', scene: 'village', spawn: 'start', eye: v(310, 145, -430), at: v(0, 108, 45), fov: 59 },
  { key: 'home', scene: 'village', spawn: 'start', eye: v(680, 96, 25), at: v(570, 44, -220), fov: 62 },
  { key: 'stage', scene: 'village', spawn: 'north', eye: v(40, 113, 940), at: v(-330, 75, 830), fov: 53 },
  { key: 'fields', scene: 'field', spawn: 'south', eye: v(0, 105, -2070), at: v(45, 45, -1680), fov: 68 },
  { key: 'longhouse', scene: 'longhouse', spawn: 'door', eye: v(0, 103, 144), at: v(0, 93, -174), fov: 64 },
];
const srv = await serve(0);
const browser = await chromium.launch({ ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}), headless: true, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const results = [];
try {
  for (const shot of shots) {
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
    const page = await context.newPage(), errors = [];
    page.on('pageerror', e => errors.push('PAGE ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push('CONSOLE ' + m.text().slice(0, 1200)); });
    const url = `http://127.0.0.1:${srv.address().port}/?debug&scene=${shot.scene}&spawn=${shot.spawn}&q=${q}`;
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 });
    await page.waitForFunction(() => window.game?.world?.ready, null, { timeout: 180000, polling: 200 });
    // Capture a real gameplay frame at the same authored camera position for A/B comparison.
    // Nothing in the simulation is changed except pausing advancement during the screenshot.
    await page.evaluate(({eye, at, fov}) => {
      window.game.game.paused = true;
      window.game.shot = () => ({ eye, at, fov, roll: 0 });
    }, shot);
    await page.evaluate(() => new Promise(resolve => { let n = 0; function f(){ if (++n > 5) resolve(); else requestAnimationFrame(f); } requestAnimationFrame(f); }));
    const canvas = page.locator('canvas').first();
    await canvas.screenshot({ path: path.join(dir, `${shot.key}.jpg`), type: 'jpeg', quality: 82, timeout: 60000 });
    const stats = await page.evaluate(() => ({ scene: window.game.game.sceneId, quality: window.game.query.get('q'), ready: window.game.world.ready, drawCalls: window.game.world.info.calls, triangles: window.game.world.info.triangles, frameMs: window.game.frameMs, plants: window.game.game.scene.instances.get('mustard')?.length ?? 0 }));
    if (stats.scene !== shot.scene || !stats.ready || stats.triangles < 1000) errors.push('invalid render telemetry');
    const record = { key: shot.key, ...stats, errors };
    results.push(record); console.log(JSON.stringify(record));
    await context.close();
  }
} finally { await browser.close(); await new Promise(resolve => srv.close(resolve)); await writeFile(path.join(dir, 'results.json'), JSON.stringify(results, null, 2) + '\n'); }
if (results.some(r => r.errors.length)) process.exitCode = 1;
