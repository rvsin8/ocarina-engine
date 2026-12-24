// Renders every effect and every tune through the real Web Audio graph and measures what comes out.
// It cannot judge taste. It can prove that nothing is silent, clipped or wildly louder than the rest.
import { build } from 'esbuild'; import { execSync } from 'node:child_process'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
export default async (h) => {
  const ids = [...new Set(execSync(`grep -rhoE "sfx\\('[a-zA-Z.]+'" packages apps/web/components apps/web/lib --include=*.ts --include=*.tsx`, { cwd: root }).toString().split('\n').map((x) => x.slice(5, -1)).filter((x) => x && !x.endsWith('.')))].concat(['step.grass', 'step.wood', 'step.stone', 'step.dirt', 'land.grass']);
  const js = (await build({ stdin: { contents: `import { AudioEngine } from './packages/engine/audio/audio'; import { SCORES } from './packages/engine/audio/scores'; window.AE = AudioEngine; window.TUNES = Object.keys(SCORES);`, resolveDir: root }, bundle: true, write: false, format: 'iife' })).outputFiles[0].text;
  const { page } = h; await page.goto(h.base + 'icon.svg').catch(() => {}); await page.goto('about:blank'); await page.addScriptTag({ content: js });
  await page.evaluate(() => {
    const real = AudioNode.prototype.connect; window.measure = async (go, ms) => { // tap whatever reaches the speakers
      let tap = null, peak = 0, sum = 0, n = 0, hot = 0, loud = 0; AudioNode.prototype.connect = function (d, ...r) { if (d === this.context.destination && !tap) { tap = this.context.createScriptProcessor(2048, 2, 1); tap.onaudioprocess = (e) => { let s = 0; const L = e.inputBuffer.getChannelData(0), R = e.inputBuffer.getChannelData(1); for (let i = 0; i < L.length; i++) { const v = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (v > peak) peak = v; if (v >= 0.999) hot++; s += v * v; } sum += s; n += L.length; loud = Math.max(loud, Math.sqrt(s / L.length)); }; real.call(this, tap); real.call(tap, d); } return real.call(this, d, ...r); };
      const a = new AE(); a.unlock(); AudioNode.prototype.connect = real; for (let i = 0; i < 50 && a.ctx.state !== 'running'; i++) await new Promise((r) => setTimeout(r, 20)); go(a); await new Promise((r) => setTimeout(r, ms)); const out = { peak, rms: Math.sqrt(sum / Math.max(1, n)), loud, hot }; a.dispose(); return out; };
  });
  const sfx = await page.evaluate(async (list) => { const res = {}, q = [...list]; await Promise.all(Array.from({ length: 4 }, async () => { while (q.length) { const id = q.shift(); res[id] = await measure((a) => a.play(id), 900); } })); return res; }, ids);
  const silent = ids.filter((i) => sfx[i].peak < 0.004), clip = ids.filter((i) => sfx[i].hot > 40), by = ids.map((i) => [i, sfx[i].loud]).sort((a, b) => b[1] - a[1]);
  h.ok(`all ${ids.length} effects make a sound`, !silent.length, silent.join(' ')); h.ok('no effect clips', !clip.length, clip.join(' ')); console.log('       loudest', by.slice(0, 6).map(([i, v]) => `${i} ${v.toFixed(2)}`).join(', '), '| quietest', by.slice(-6).map(([i, v]) => `${i} ${v.toFixed(3)}`).join(', '));
  const music = await page.evaluate(async () => { const res = {}; await Promise.all(TUNES.map(async (t) => { res[t] = await measure((a) => a.music(t), 12000); })); return res; });
  for (const [t, m] of Object.entries(music)) h.ok(`tune "${t}" plays at a sane level`, m.rms > 0.008 && m.rms < 0.3 && m.hot < 40, `peak ${m.peak.toFixed(2)}, average ${m.rms.toFixed(3)}`);
};
