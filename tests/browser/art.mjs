// Every place in the campaign is drawn with its full finish. The painted layer is allowed to fail softly for a player, so it has to fail loudly here.
export const view = { w: 480, h: 270 };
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
    const cry = h.errors.slice(start).filter((e) => /plain finish|shader|WebGLProgram|not a function|undefined/i.test(e) && !/GL Driver Message/.test(e)); h.ok(`${scene} at ${q}`, r.scene === scene && r.art && !cry.length && (!r.want || r.trees > 0), cry[0]?.slice(0, 220) ?? `${r.info.calls} calls, ${r.info.triangles} triangles${r.art ? '' : ', no painted layer'}`); if (q === 'low' && r.art) { await page.waitForFunction(() => window.game.veil < .02); await h.frames(2); await h.shot(scene); }
  }
};
