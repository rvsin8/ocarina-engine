// Every place in the campaign is drawn with its full finish. The painted layer is allowed to fail softly for a player, so it has to fail loudly here.
export const view = { w: 480, h: 270 };
// A bad HDR sample can turn the whole bloom chain black without a GL error.
// Read the game canvas during the frame so the HTML dialogue can't pass this check.
async function checkDaylight(h, quality, scene) {
  const { page } = h;
  await page.waitForFunction(() => window.game.veil === 0 && document.querySelector('[data-testid=dialogue] .go-on'), null, { timeout: 90000 });
  if (scene === 'k-mela') {
    await page.getByTestId('dialogue').click();
    await page.waitForFunction(() => window.game.game.dialogue.line?.text === 'Five rupees. A whole fair.' && document.querySelector('.go-on'), null, { timeout: 90000 });
  }
  const checkBloom = quality === 'high' && scene === 'k-mela';
  const [lit, injected] = await page.evaluate(async (checkBloom) => {
    const sample = document.createElement('canvas');
    sample.width = 16;
    sample.height = 9;
    const ctx = sample.getContext('2d');
    // A non-finite highlight used to propagate through every level of
    // the blur. Seed one in the actual HDR target for a single frame.
    const { scene, gl } = window.game.world;
    const after = scene.onAfterRender;
    let injected = false;
    if (checkBloom) scene.onAfterRender = function (...args) {
      after.apply(this, args);
      const target = gl.getRenderTarget();
      if (!target || injected) return;
      const c = gl.getContext(), box = c.getParameter(c.SCISSOR_BOX);
      const enabled = c.isEnabled(c.SCISSOR_TEST);
      c.enable(c.SCISSOR_TEST);
      c.scissor(target.width >> 1, target.height >> 1, 2, 2);
      c.clearBufferfv(c.COLOR, 0, new Float32Array([NaN, Infinity, 0, 1]));
      c.scissor(...box);
      if (!enabled) c.disable(c.SCISSOR_TEST);
      injected = true;
    };
    try {
      await new Promise(requestAnimationFrame);
    } finally {
      scene.onAfterRender = after;
    }
    ctx.drawImage(window.game.world.gl.domElement, 0, 0, 16, 9);
    const { data } = ctx.getImageData(0, 0, 16, 9);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] > 150) count++;
    return [count, injected];
  }, checkBloom);
  if (checkBloom) h.ok('exercised the HDR bloom filter', injected);
  h.ok('daylight in ' + scene + ' on ' + quality, lit > 36, lit + '/144 samples lit');
}
const PLACES = [['1.1', 'k-lohri'], ['2.1', 'k-then'], ['2.2', 'k-then-eve'], ['3.0','gate-court'], ['4.1', 'k-mela'], ['4.3', 'k-mela-eve'], ['5.1', 'k-leave'], ['5.2', 'k-leave-eve'], ['5.3', 'k-leave-dawn'], ['6.0', 'k-cab'], ['6.5', 'k-room'], ['7.1', 'k-return'], ['8.1', 'k-last']];
export default async (h) => {
  const { page, open, ready } = h, only = process.env.PLACE?.split(',');
  for (const [at, scene] of PLACES) for (const q of ['low', 'high']) {
    if (only && !only.includes(scene)) continue; const start = h.errors.length; await open(`?papa=${at}&debug&q=${q}`); await ready(180000); let r = null;
    for (let i = 0; i < 60; i++) { r = await page.evaluate(() => { const s = window.game, w = s.world, trees = w.scene.getObjectByName('Karwal | groves'); return { scene: s.game.sceneId, art: !!s.art, failed: s.artFailed ?? null, want: [...s.game.scene.instances.keys()].some((k) => k.startsWith('tree-')), trees: trees ? trees.children.length : 0, info: w.info }; }); if (r.art) break; await page.waitForTimeout(400); }
    const required = {
      'k-cab': ['New York | west bank', 'New York | river snow', 'New York | tail light spill'],
      'k-mela': ['Mela | jhula', 'Mela | cradle 3'],
      'k-mela-eve': ['Mela | jhula', 'Mela | cradle 3'],
      'k-lohri': ['Karwal | window light', 'Karwal | homeward flock'],
    }[scene];
    if (required) {
      const missing = await page.evaluate(names => names.filter(n => !window.game.world.scene.getObjectByName(n)), required);
      h.ok(scene + ' has its scenery at ' + q, !missing.length, missing.join(', '));
    }
    if ((scene === 'k-then' || scene === 'k-mela') && r.art) await checkDaylight(h, q, scene);
    const cry = h.errors.slice(start).filter((e) => /plain finish|shader|WebGLProgram|not a function|undefined/i.test(e) && !/GL Driver Message/.test(e)); h.ok(`${scene} at ${q}`, r.scene === scene && r.art && !cry.length && (!r.want || r.trees > 0), cry[0]?.slice(0, 220) ?? `${r.info.calls} calls, ${r.info.triangles} triangles${r.art ? '' : ', no painted layer'}`); if (q === 'low' && r.art) { await page.waitForFunction(() => window.game.veil < .02); await h.frames(2); await h.shot(scene); }
  }
  // Opened by itself every chapter has its brick. Played straight through, the canal once took it away for good.
  if (!only) {
    await open('?papa=2.1&debug&q=high'); await ready(180000); const drawn = (scene) => page.waitForFunction((id) => { const s = window.game; return s.game.sceneId === id && s.world.ready && !s.artBusy && (id.startsWith('gate-') || !!s.art); }, scene, { timeout: 180000 });
    const go = async (scene, spawn, ch, beat) => { await page.evaluate(([a, b, c, d]) => { const g = window.game.game; g.dialogue.close(); if (c) { g.save.papa.ch = c; g.save.papa.beat = d; } g.goTo(a, b); }, [scene, spawn, ch, beat]); await drawn(scene); await h.frames(4); };
    await drawn('k-then'); await h.frames(4); await go('gate-court', 'start', 3, 1); await go('k-leave', 'day', 5, 0);
    const walls = await page.evaluate(() => { const w = window.game.world, seen = new Set(), out = { brick: 0, bare: 0 }; w.scene.traverse((o) => { const m = o.material; if (!m?.isMaterial || seen.has(m) || !/karwal-(brick|plaster|stone|timber|column|paving)/.test(m.customProgramCacheKey?.() ?? '')) return; seen.add(m); const u = w.gl.properties.get(m).uniforms; if (!u) return; out[u.uBrick?.value?.image ? 'brick' : 'bare']++; }); return out; });
    h.ok('walls keep their brick after the canal', walls.brick > 0 && !walls.bare, JSON.stringify(walls));
  }
};
