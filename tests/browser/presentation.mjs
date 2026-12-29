// The entire canal scene stays in view on rotation. The reader also works without WebGL.
export const view = { w: 1024, h: 640, touch: true };
export default async (h) => {
  const { page, open, ready, ok } = h;
  await open('?debug&q=low');
  await ready(180000);
  await page.waitForFunction(() => window.game.art && window.game.veil < .02, null, { timeout: 90000 });
  await page.evaluate(() => document.fonts.ready.then(() => true));
  const art = page.locator('.front .karwal img');
  await art.evaluate(img => img.decode());
  ok('the canal illustration loads with the menu', await art.isVisible());
  await page.emulateMedia({ reducedMotion: 'reduce' });
  ok('the illustration stays still with reduced motion', await page.locator('.front .karwal').evaluate(
    el => !el.getAnimations({ subtree: true }).length));
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  const layouts = [[1440, 900], [1024, 640], [960, 540], [390, 844], [844, 390], [320, 568], [568, 320], [667, 375]];
  for (const [width, height] of layouts) {
    await page.setViewportSize({ width, height });
    await h.frames(3);
    const cover = await art.evaluate(async img => {
      await img.decode();
      const r = img.getBoundingClientRect();
      const clear = [...document.querySelectorAll('.front header, .front nav, .front .fiction')].every(el => {
        const b = el.getBoundingClientRect();
        return b.right <= r.left + 1 || b.bottom <= r.top + 1 || b.top >= r.bottom - 1;
      });
      return img.currentSrc.endsWith('/paintings/canal.webp') && img.naturalWidth >= 1280 &&
        img.naturalWidth * 3 === img.naturalHeight * 4 && getComputedStyle(img).objectFit === 'contain' &&
        r.width >= 200 && r.height >= 128 && r.left >= -1 && r.right <= innerWidth + 1 &&
        r.top >= -1 && r.bottom <= innerHeight + 1 && clear;
    });
    ok('the whole canal is clear of the title and controls at ' + width, cover);
    const clipped = await page.evaluate(() => {
      const check = [...document.querySelectorAll('.front h1, .front nav button')];
      return check.filter((el) => {
        const r = el.getBoundingClientRect();
        return r.left < -1 || r.right > innerWidth + 1 || r.top < -1 || r.bottom > innerHeight + 1 ||
          r.height < 43.5 || !el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2));
      }).map((el) => el.innerText);
    });
    ok('title and four reachable actions at ' + width, !clipped.length && await page.locator('.front nav button').count() === 4, clipped.join(', '));
    const notice = await page.locator('.front .fiction').boundingBox();
    ok('the fiction notice remains visible at ' + width, notice && notice.y >= 0 && notice.y + notice.height <= height + 1);
    await h.shot('front-' + width);
  }
  await page.getByRole('button', { name: 'Eight photographs' }).tap();
  await page.getByRole('button', { name: 'Close album' }).tap();
  ok('closing the introduction returns to the title', await page.getByTestId('begin').isVisible());

  for (const [open, close] of [['Settings', 'Done'], ['Choose a journey', 'Back']]) {
    await page.getByRole('button', { name: open, exact: true }).tap();
    await page.locator('.sheet-body').evaluate(el => { el.scrollTop = el.scrollHeight; });
    const exit = page.getByRole('button', { name: close, exact: true });
    ok('can leave ' + open + ' after scrolling a short screen', await exit.evaluate(el => {
      const r = el.getBoundingClientRect();
      return r.top >= 0 && r.bottom <= innerHeight && el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
    }));
    await exit.tap();
  }

  const blocked = await h.ctx.newPage(), unexpected = [];
  blocked.on('pageerror', (e) => { if (!/webgl context/i.test(e.message)) unexpected.push(e.message); });
  blocked.on('console', (m) => { if (m.type() === 'error' && !/webgl context/i.test(m.text())) unexpected.push(m.text()); });
  await blocked.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (kind, ...args) {
      return /webgl/.test(kind) ? null : get.call(this, kind, ...args);
    };
  });
  await blocked.goto(h.base);
  await blocked.getByRole('button', { name: 'Read eight photographs' }).tap();
  await blocked.locator('.spread img').evaluate((img) => img.decode());
  ok('a real graphics failure still opens the illustrated story', await blocked.locator('.spread').isVisible() && !unexpected.length, unexpected.join(', '));
  await blocked.close();
};
