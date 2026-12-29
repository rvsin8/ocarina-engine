// The meter and route must not compete with either thumb.
export const view = { w: 844, h: 390, touch: true };
export default async (h) => {
  const { page, open, ready, ok } = h;
  await open('?debug&q=probe&papa=6.0');
  await ready();
  await page.locator('.meter').waitFor();
  await page.evaluate(() => document.fonts.ready.then(() => true));
  for (const [width, height] of [[844, 390], [667, 375], [390, 844]]) {
    await page.setViewportSize({ width, height });
    await h.frames(2);
    const issues = await page.evaluate(() => {
      const selectors = ['.meter', '.bearing', '.purpose', '.touch .stick', '.touch .thumbs', '.menu-key'];
      const rects = selectors.map((sel) => document.querySelector(sel).getBoundingClientRect());
      const issues = [];
      for (const [i, a] of rects.entries()) {
        if (!a.height || !a.width || a.top < 0 || a.left < 0 || a.bottom > innerHeight + 1 || a.right > innerWidth + 1) issues.push(selectors[i] + ' clipped');
        for (let j = 0; j < i; j++) {
          const b = rects[j];
          if (Math.min(a.right, b.right) > Math.max(a.left, b.left) && Math.min(a.bottom, b.bottom) > Math.max(a.top, b.top))
            issues.push(selectors[i] + ' overlaps ' + selectors[j]);
        }
      }
      return issues;
    });
    ok('route, meter, directions and controls stay clear at ' + width, !issues.length, issues.join(', '));
    await h.shot('shift-' + width);
  }
};
