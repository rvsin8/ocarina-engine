// Two genuine tabs in the test's disposable context share the same storage.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
const root = fileURLToPath(new URL('../../', import.meta.url));
export const view = { w: 844, h: 390, touch: true };
export default async ({ page, ctx, base, open, ready, ok, errors, shot }) => {
  const url = '?debug&q=probe';
  const button = (p, name) => p.getByRole('button', { name, exact: true });
  const settled = (p) => p.waitForFunction(() => {
    const s = window.game;
    return document.querySelector('.on-play') && s?.world?.ready && s.game.phase === 'play' && s.game.tick > 10;
  }, null, { timeout: 90000 });
  const data = (i) => page.evaluate((n) => localStorage.getItem('ocarina-engine/save/' + n + '/a'), i);
  await open(url);
  await ready();
  await page.evaluate(() => localStorage.setItem('ocarina-engine/save/0/a', 'unreadable'));
  await page.reload();
  await ready();
  await page.getByTestId('begin').tap();
  await settled(page);
  await button(page, 'Menu').tap();
  ok('Begin skips a damaged journey', await data(0) === 'unreadable' && !!await data(1));

  const first = await data(1);
  const other = await ctx.newPage();
  other.on('pageerror', (e) => errors.push('second tab ' + e.message));
  try {
    if (process.env.PAPA_TWO_RENDERERS === '1') {
      await other.goto(base + url);
      await other.getByTestId('continue').tap({ timeout: 120000 });
      await settled(other);
      await button(other, 'Menu').tap();
      await button(other, 'Save and close').tap();
      await other.getByTestId('continue').waitFor();
    } else {
      // Isolate the write from the cost of a second software-rendered village.
      // The second tab uses the production codec, backup and localStorage.
      const js = await build({ entryPoints: [root + 'packages/gameplay/inventory/save.ts'],
        bundle: true, write: false, format: 'iife', globalName: 'progress' });
      await other.goto(base + '?photos');
      await other.addScriptTag({ content: js.outputFiles[0].text });
      const wrote = await other.evaluate(() => {
        const store = new window.progress.SaveStore(localStorage), s = store.read(1);
        if (!s?.papa) return false;
        s.ticks += 400;
        s.papa.album.push('photo-boy');
        return store.write(1, s) && store.read(1)?.papa?.album.includes('photo-boy');
      });
      ok('another tab commits a newer checkpoint and its photograph', wrote);
    }
  } finally { await other.close(); }
  await page.bringToFront();
  const newer = await data(1);
  ok('the second tab progressed', !!newer && newer !== first);
  await button(page, 'Save and close').tap();
  ok('a stale tab stays open instead of replacing a newer save',
    await page.getByRole('dialog', { name: 'Paused', exact: true }).getByRole('alert').innerText().then((text) => text.includes('another tab')) && await data(1) === newer);
  const saveAs = button(page, 'Save in an empty slot');
  await page.waitForFunction(() => {
    const el = document.querySelector('.save-recovery button'), b = el?.getBoundingClientRect();
    return b && el.contains(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2));
  });
  await shot('conflict');
  await saveAs.tap();
  ok('the older playthrough can be kept separately', await data(0) === 'unreadable' && await data(1) === newer && !!await data(2) && await data(2) !== newer);
  await button(page, 'Save and close').tap();
  await page.reload();
  await ready();
  await page.getByTestId('continue').tap();
  await settled(page);
  ok('Continue opens the recovered copy after a full reload', await page.evaluate(() => window.game.game.slot === 2));

  // Force a quota failure, then lift it while the pause letter is still open.
  await button(page, 'Menu').tap();
  const before = await data(2);
  await page.evaluate(() => {
    window.writeNormally = Storage.prototype.setItem;
    Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
  });
  await button(page, 'Save and close').tap();
  ok('a denied checkpoint keeps the previous save and explains how to retry',
    await data(2) === before && await page.getByRole('dialog', { name: 'Paused', exact: true }).getByRole('alert').innerText().then((text) => text.includes('free space')));
  await page.evaluate(() => { Storage.prototype.setItem = window.writeNormally; });
  await page.getByTestId('save').tap();
  ok('retry works without reloading', await page.getByTestId('save').innerText() === 'Saved' && await data(2) !== before);
  await button(page, 'Save and close').tap();
  await page.getByTestId('new').tap();
  ok('damaged data remains reserved for explicit erasure', await page.getByText(/Unreadable save/).isVisible());
  await page.evaluate(() => {
    localStorage.setItem('ocarina-engine/photo/0/p-mustard', 'removed');
    localStorage.setItem('ocarina-engine/photo/1/p-mustard', 'protected');
  });
  await button(page, 'Erase').first().tap();
  await button(page, 'Erase for good').tap();
  await page.getByTestId('slot-0').waitFor();
  ok('erase clears only this journey’s photos', await page.evaluate(() =>
    !localStorage.getItem('ocarina-engine/photo/0/p-mustard') && localStorage.getItem('ocarina-engine/photo/1/p-mustard') === 'protected'));
};
