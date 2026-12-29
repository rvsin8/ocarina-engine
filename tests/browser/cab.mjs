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

  // Keep the route readable with real labels from the later shifts. Fit
  // the longest names synchronously so the probe's next tick can't reset them.
  for (const touch of [true, false]) {
    await page.evaluate(t=>window.game.setSettings({touch:t?'on':'off'}),touch);
    await h.frames(2);
    for(const [width,height] of [[1440,900],[1024,768],[864,486],[844,390],[768,432],[667,375],[390,844]]) {
      await page.setViewportSize({width,height});
      await h.frames(2);
      const issues = await page.evaluate(touch=>{
        const problems=[];
        const story=document.querySelector('.story'), label=story.querySelector('.bearing b');
        const text=label.textContent;
        if (story.dataset.touch!==String(touch)) problems.push('input method');
        const box=name=>story.querySelector(name).getBoundingClientRect();
        const hits=(a,b)=>Math.min(a.right,b.right)>Math.max(a.left,b.left)
          && Math.min(a.bottom,b.bottom)>Math.max(a.top,b.top);
        const long=['The man in the good coat · the tall building',
          'A boy with a tin trunk · a number on a scrap of paper'];
        for(const name of long) {
          label.textContent=name;
          const p=box('.purpose'), r=box('.bearing'), m=box('.meter');
          if (hits(p,r)||hits(m,p)||hits(m,r)) problems.push('overlap');
          if (r.left<0 || r.right>innerWidth+1 || label.scrollWidth>label.clientWidth+1) problems.push('clipped');
        }
        label.textContent=text;
        return problems;
      },touch);
      ok('long fares at '+width+' with '+(touch?'touch':'keyboard'),!issues.length,issues.join(', '));
    }
  }
};
