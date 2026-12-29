// Portrait reading without WebGL, then the in-game letter on a narrow phone.
export const view = { w: 390, h: 844, touch: true };
export default async (h) => {
  const { page, open, ready, ok } = h;
  const button = (name) => page.getByRole('button', { name, exact: true });
  await open('?photos');
  await page.locator('.spread').waitFor();
  ok('the introduction does not allocate a game canvas', await page.locator('canvas').count() === 0);
  for (let i = 0; i < 8; i++) {
    if (i === 4) await page.setViewportSize({ width: 667, height: 375 });
    const caption = page.locator('.spread figcaption');
    await page.getByText(new RegExp((i + 1) + ' of 8')).waitFor();
    await page.locator('.spread img').evaluate((img) => img.decode());
    const framed = await page.locator('.exposure img').evaluate((img, i) => {
      const { offsetLeft: x, offsetTop: y, clientWidth: w, clientHeight: h, parentElement: frame } = img;
      const dx = -x - i % 2 * w / 2, dy = -y - Math.floor(i % 4 / 2) * h / 2;
      return img.currentSrc.endsWith((i < 4 ? 'summer' : 'winter') + '.webp') &&
        dx >= 0 && dy >= 0 && dx + frame.clientWidth <= w / 2 && dy + frame.clientHeight <= h / 2;
    }, i);
    ok('print ' + (i + 1) + ' shows just its own painted panel', framed);
    const fits = await page.evaluate(() => {
      const sheet = document.querySelector('.photographs');
      return sheet.scrollWidth <= sheet.clientWidth + 1 && !document.querySelector('canvas');
    });
    ok('print ' + (i + 1) + ' has both scripts and fits', fits && /[ਅ-੯]/.test(await caption.innerText()) && /[A-Za-z]/.test(await caption.innerText()));
    if (i === 0 || i === 4) await h.shot('reader-' + i);
    if (i < 7) await button('Next photo').tap();
  }
  ok('preview cannot unlock or overwrite a journey', await page.evaluate(() => !Object.keys(localStorage).some((k) => k.startsWith('ocarina-engine/save/'))));
  await open('?debug&q=probe&papa=2.1&album=photo-boy,pump');
  await ready();
  await h.until((s) => s.phase === 'play', 'chapter two');
  await button('Menu').tap();
  await page.locator('.open-print').first().tap();
  const modal = page.getByRole('dialog', { name: 'Photograph', exact: true });
  await modal.waitFor();
  await button('Next').tap();
  ok('an enlarged print can turn to its neighbour', (await modal.innerText()).includes('bigger than I was'));
  await h.shot('letter');
  await page.keyboard.press('Escape');
  await modal.waitFor({ state: 'hidden' });
  ok('closing a print keeps the letter open', await page.getByTestId('resume').isVisible());
  await page.getByTestId('resume').tap();
  await h.ticks(5);
  ok('the story continues', await button('Menu').isVisible());
};
