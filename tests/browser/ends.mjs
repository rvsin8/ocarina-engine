// Falling in battle and finishing the story.
export default async (h) => {
  const { page, open, ready } = h; await open('?debug&q=probe&scene=hollow&spawn=entry'); await ready(); let s = await h.until((q) => q.phase === 'play' && !q.busy, 'play');
  await page.evaluate(() => { window.game.game.player.health = 2; }); // skip the slow part: enemies still have to land the last blow
  for (let i = 0; i < 120 && s.phase !== 'dead'; i++) { const f = s.foes.find((q) => q.type === 'burr'); if (f && f.d > 90) await h.head(s, f.x, f.z); else await h.keys([]); s = await h.look(); } await h.keys([]); await page.waitForSelector('[data-testid="retry"]', { timeout: 60000 }); await page.waitForTimeout(900); h.ok('losing all health ends the attempt', s.phase === 'dead' || s.hp <= 0); await h.shot('1-defeat');
  await h.click('retry'); s = await h.until((q) => q.phase === 'play' && q.hp > 2, 'retry'); h.ok('trying again restores health', s.hp >= 12, `health ${s.hp}`);
  await open('?debug&q=probe&scene=village&spawn=festival&won'); await ready(); await page.waitForFunction(() => /ember|festival/i.test(document.querySelector('.end, .victory')?.textContent ?? ''), null, { timeout: 60000 }).catch(() => {}); await page.waitForTimeout(1500); const txt = await page.evaluate(() => document.body.innerText.slice(0, 300)); h.ok('the ending plays', /festival|ember/i.test(txt), txt.replace(/\s+/g, ' ').slice(0, 90)); await h.shot('2-ending');
};
