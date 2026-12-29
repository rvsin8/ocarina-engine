// The campaign from the front door, with a keyboard: begin, listen, walk, pause, save, reload, carry on where you were.
const papa = (page) => page.evaluate(() => { const g = window.game.game, p = g.save.papa, st = [...g.actors.all()].find((a) => a.type === 'stage'), at = window.game.story?.beatOf?.(g.save)?.at?.(st); return { ch: p.ch, beat: p.beat, at: at ? { x: at.x, z: at.z } : null, tick: g.tick }; });
const both = (t) => /[\u0A00-\u0A7F]{3}/.test(t ?? '') && /[A-Za-z]{3}/.test(t ?? '');
export const view = { w: 960, h: 540 };
/** Walk where the story points, round corners the way a person would, until somebody talks. */
const follow = async (h, page, max = 90) => { for (let i = 0; i < max; i++) { const s = await h.look(); if (s.talk) return true; if (s.busy || s.phase !== 'play') { await h.keys([]); continue; } const w = await page.evaluate(() => { const g = window.game.game, st = [...g.actors.all()].find((a) => a.type === 'stage'), q = window.game.story.beatOf(g.save)?.at?.(st); if (!q) return null; const p = g.player.pos, r = g.scene.nav.path(p, q).filter((k) => Math.hypot(k.x - p.x, k.z - p.z) > 46); return r[0] ?? { x: q.x, z: q.z }; }); if (!w) { await h.keys([]); continue; } await h.head(s, w.x, w.z); await h.ticks(5); } await h.keys([]); return (await h.look()).talk; };
export default async (h) => {
  const { page, open, ready } = h; await open('?debug&q=probe'); await ready(); await h.frames(3); const front = await page.evaluate(() => document.querySelector('.front')?.innerText ?? ''); h.ok('the title is in both scripts', both(front)); h.ok('it says plainly that the family is invented', /invented/.test(front)); await h.shot('1-title');
  await h.click('begin'); let s = await h.until((q) => q.scene === 'k-lohri' && q.phase === 'play', 'the first chapter opens'); await h.frames(4); await h.shot('2-card');
  h.ok('following the children leads to someone who speaks', await follow(h, page)); await h.keys([]); await h.frames(3); const line = await h.see('dialogue'); h.ok('people speak Punjabi, with English beneath', both(line), line?.slice(0, 80));
  const speaker = await page.getByTestId('dialogue').evaluate(line => {
    const nodes = [line, ...line.querySelectorAll('*')];
    return !line.querySelector('img, picture, svg, canvas') &&
      nodes.every(el => !getComputedStyle(el).backgroundImage.includes('url('));
  });
  h.ok('the live cast speaks without a cut-in portrait', speaker);
  await h.shot('3-subtitles');
  for (let i = 0; i < 160 && (s = await h.look()).talk; i++) await h.tap('e'); await h.until((q) => !q.talk && !q.busy, 'they finish'); const a = await h.frames(3); h.ok('there is something to do', both(await h.see('objective')) || (await h.see('objective'))?.length > 8, await h.see('objective'));
  await h.keys(['w']); await h.ticks(30); await h.keys([]); const b = await h.frames(3); h.ok('W walks', Math.hypot(b.x - a.x, b.z - a.z) > 40, `${Math.hypot(b.x - a.x, b.z - a.z).toFixed(0)} units`);
  await page.keyboard.press('Escape'); await page.waitForSelector('[data-testid="save"]', { timeout: 60000 }); await h.shot('4-letter'); const t0 = (await papa(page)).tick; await page.waitForTimeout(700); h.ok('the world waits while the letter is open', (await papa(page)).tick === t0); await h.click('save'); await page.waitForTimeout(400);
  // Tree edges can carry partial coverage in the render buffer. Pass a known
  // patch through the shutter and check the actual encoded print after saving.
  const print = await page.evaluate(async () => {
    const s = window.game, original = s.canvas, source = document.createElement('canvas');
    const key = 'ocarina-engine/photo/' + s.game.slot + '/p-mustard';
    source.width = 900; source.height = 400;
    const paint = source.getContext('2d');
    paint.fillStyle = 'rgba(88, 192, 60, 0.5)';
    paint.fillRect(0, 0, source.width, source.height);
    try {
      s.canvas = source;
      s.photo = 'p-mustard';
      s.develop();
    } finally { s.canvas = original; }
    const url = localStorage.getItem(key);
    localStorage.removeItem(key);
    if (!url) return false;
    const image = new Image();
    image.src = url;
    await image.decode();
    paint.clearRect(0, 0, source.width, source.height);
    paint.drawImage(image, 0, 0);
    const [r, g, b, a] = paint.getImageData(300, 200, 1, 1).data;
    return image.width === 600 && image.height === 400 && a === 255 && g > r && g > b;
  });
  h.ok('a player photograph keeps the foliage opaque on the album page', print);
  // Every control on the letter can be reached and seen with a keyboard alone.
  await page.keyboard.press('Tab'); const ring = await page.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e); return { tag: e.tagName, text: e.innerText?.slice(0, 20), ring: c.outlineStyle !== 'none' || c.boxShadow !== 'none' }; }); h.ok('focus lands on a control and shows', ring.tag !== 'BODY' && ring.ring, JSON.stringify(ring));
  const was = await papa(page); await page.reload(); await ready(); await h.click('continue'); await h.until((q) => q.scene === 'k-lohri' && q.phase === 'play', 'the journey resumes'); const now = await papa(page); h.ok('a reload keeps the chapter and the place in it', now.ch === was.ch && now.beat === was.beat, JSON.stringify([was, now]));
  // A chapter asked for by address starts there, and its checkpoint holds through a scene change.
  await open('?papa=2.1&debug&q=probe'); await ready(); s = await h.until((q) => q.scene === 'k-then', 'the photograph opens'); for (let i = 0; i < 160 && ((s = await h.look()).talk || s.busy); i++) await h.tap('e'); h.ok('inside the photograph he is a boy', (await page.evaluate(() => window.game.game.player.view.model)) === 'cast/papa-boy' || (await page.evaluate(() => window.game.game.player.view.model)).includes('boy'), await page.evaluate(() => window.game.game.player.view.model)); await h.shot('5-photograph');
};
