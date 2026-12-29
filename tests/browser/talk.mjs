// Talk to an NPC, save, reload the page, carry on.
export default async (h) => {
  const { page, open, ready } = h; await open('?debug&q=probe'); await ready(); await h.click('new'); await page.waitForTimeout(300); await h.click('tale'); let s = await h.until((q) => q.phase === 'play' && !q.busy, 'play'); await h.frames(2);
  const before = await h.see('objective'); await h.go(150, -260); await h.go(60, -190, 40); for (let i = 0; i < 40; i++) { s = await h.look(); if (s.prompt === 'Talk') { await h.keys([]); s = await h.look(); if (s.prompt === 'Talk') break; } await h.head(s, 20, -136); if (Math.hypot(s.x - 20, s.z + 136) < 60) { await h.look(); await h.keys([]); await h.look(); } } h.ok('an NPC offers to talk', s.prompt === 'Talk', await h.see('prompt')); await h.shot('0-prompt'); await h.tap('e');
  await h.until((q) => q.talk, 'dialogue opens'); await h.frames(8); const line = await h.see('dialogue'); h.ok('dialogue appears on screen', (line ?? '').length > 20, line?.slice(0, 60)); await h.shot('4-dialogue');
  for (let i = 0; i < 80 && (s = await h.look()).talk; i++) await h.tap('e'); await h.until((q) => !q.talk && !q.busy, 'dialogue closes'); await h.frames(3); const after = await h.see('objective'); h.ok('the talk moves the story on', after && after !== before, after);
  await h.go(170, -120, 60); await page.keyboard.press('Escape'); await page.waitForSelector('[data-testid="save"]', { timeout: 60000 }); await h.shot('5-pause'); await h.click('save'); await page.waitForTimeout(500);
  const saved = await page.evaluate(() => {
    const primary = localStorage.getItem('ocarina-engine/save/0/a');
    return !!primary && primary === localStorage.getItem('ocarina-engine/save/0/b');
  });
  h.ok('the first journey has a primary save and matching backup', saved);
  await page.reload();
  await ready();
  await h.click('continue');
  await h.until((q) => q.scene === 'village' && q.phase === 'play' && !q.busy, 'journey resumes');
  await ready();
  await h.frames(4);
  const back = await h.see('objective');
  h.ok('progress survives a page reload', !!after && back === after, back);
  await h.shot('6-after-reload');
};
