// npm run test:browser [name …]   Drives the production build (npm run build first) in headless Chromium, one browser per file.
import { spawn } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { stat } from 'node:fs/promises'; import path from 'node:path'; import { cpus } from 'node:os';
const here = path.dirname(fileURLToPath(import.meta.url)), ALL = ['story', 'talk', 'combat', 'duel', 'doors', 'ends', 'audio', 'papa', 'phone', 'journeys', 'art', 'gate', 'recovery', 'album', 'replay', 'presentation'], args = process.argv.slice(2);
if (args[0] === '--one') {
  const { hand } = await import('./hand.mjs'), name = args[1], mod = await import(`./${name}.mjs`), h = await hand(name, mod.view); let bad = 0;
  try { await mod.default(h); } catch (e) { h.ok(`finished (${e.message.split('\n')[0].slice(0, 500)})`, false); await h.shot('failed').catch(() => {}); }
  const errors = h.errors.filter((e) => !/GL Driver Message|THREE\.Clock|ScriptProcessorNode/.test(e)); h.ok('no errors in the console', !errors.length, errors.slice(0, 3).join(' | ')); bad = h.checks.filter((c) => !c.pass).length; await h.close(); process.exit(bad ? 1 : 0);
}
await stat(path.join(here, '../../apps/web/out/index.html')).catch(() => { console.error('Build the game first: npm run build'); process.exit(1); });
const t0 = Date.now(), queue = [...(args.length ? args : ALL)], runs = [], one = (n) => new Promise((done) => { const p = spawn(process.execPath, [fileURLToPath(import.meta.url), '--one', n], { stdio: 'inherit' }); p.on('exit', (c) => done([n, c])); });
// Software rendering keeps two cores busy per browser. More at once starves them all and makes the scripted hands clumsy.
const jobs = Number(process.env.JOBS ?? Math.max(1, Math.min(2, Math.floor(cpus().length / 2))));
if (!Number.isInteger(jobs) || jobs < 1 || jobs > 16 || queue.some((n) => !ALL.includes(n))) throw Error('Unknown suite or invalid JOBS');
await Promise.all(Array.from({ length: jobs }, async () => { while (queue.length) runs.push(await one(queue.shift())); }));
const failed = runs.filter(([, c]) => c !== 0); console.log(failed.length ? `\nFailed: ${failed.map(([n]) => n).join(', ')}` : `\nAll ${runs.length} browser runs passed`, `in ${((Date.now() - t0) / 1000).toFixed(0)}s`); process.exit(failed.length ? 1 : 0);
