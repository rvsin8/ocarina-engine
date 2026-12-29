// usage: node sheet.mjs out.png cols w h '<json shots>'
import { createRequire } from 'node:module'; import { createServer } from 'node:http'; import { readFile } from 'node:fs/promises'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'); const require = createRequire(path.join(root, 'package.json')); const esbuild = require('esbuild');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = createRequire('/opt/node-tools/')('playwright')); }
const [out, cols, w, h, shots] = process.argv.slice(2);
const js = (await esbuild.build({ entryPoints: [path.join(root, 'tools/preview/main.ts')], bundle: true, write: false, format: 'esm', tsconfig: path.join(root, 'tsconfig.json'), logLevel: 'error' })).outputFiles[0].text;
const srv = createServer(async (q, r) => { const u = decodeURIComponent(q.url.split('?')[0]); if (u === '/favicon.ico') { r.statusCode = 204; return r.end(); } if (u === '/') { r.setHeader('content-type', 'text/html'); return r.end('<body style="margin:0"><script type="module" src="/m.js"></script>'); } if (u === '/m.js') { r.setHeader('content-type', 'text/javascript'); return r.end(js); } try { r.end(await readFile(path.join(root, 'apps/web/public', u))); } catch { r.statusCode = 404; r.end(); } }).listen(0);
const b = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const p = await b.newPage({ viewport: { width: 400, height: 300 } }); p.on('pageerror', (e) => console.error('ERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.error(m.text()));
await p.goto(`http://localhost:${srv.address().port}/`); await p.waitForFunction('window.ready');
if (out === 'prints') {
  const { writeFile } = await import('node:fs/promises');
  const prints = await p.evaluate(() => window.roofPrints());
  for(const [id,url] of Object.entries(prints))
    await writeFile(path.join(root,'apps/web/public/tex/print-'+id+'.webp'),Buffer.from(url.split(',')[1],'base64'));
  await b.close(); srv.close(); process.exit(0);
}
if (out === 'children') {
  const { writeFile } = await import('node:fs/promises');
  const url = await p.evaluate(() => window.childrenPrint());
  await writeFile(path.join(root,'apps/web/public/tex/siblings.webp'),Buffer.from(url.split(',')[1],'base64'));
  await b.close(); srv.close(); process.exit(0);
}
if (out === 'portraits') { // node sheet.mjs portraits [size] [ids…]
  const { readdir, mkdir, writeFile } = await import('node:fs/promises'), dir = path.join(root, 'apps/web/public/portraits'); await mkdir(dir, { recursive: true });
  for (const f of await readdir(path.join(root, 'apps/web/public/models/cast'))) { const id = f.replace('.glb', ''); if (w && !process.argv.slice(4).includes(id)) continue; const url = await p.evaluate(([i, n]) => window.portrait(i, n), [id, +(cols ?? 224)]); await writeFile(path.join(dir, id + '.webp'), Buffer.from(url.split(',')[1], 'base64')); }
  await b.close(); srv.close(); process.exit(0);
}
const s = JSON.parse(shots); await p.evaluate(([a, c, x, y]) => window.sheet(a, c, x, y), [s, +cols, +w, +h]);
await p.setViewportSize({ width: +cols * +w, height: Math.ceil(s.length / +cols) * +h }); await p.locator('canvas').screenshot({ path: out }); await b.close(); srv.close();
