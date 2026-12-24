// Title → new game → pick a hero → walk about, camera in tow.
export default async (h) => {
  const { page, open, ready } = h; await open('?debug&q=probe'); await ready(); await h.frames(3); await h.shot('1-title');
  await h.click('new'); await page.waitForTimeout(300); if (await page.$('[data-testid="slot-0"]')) await h.click('slot-0'); await page.waitForSelector('[data-testid="begin"]', { timeout: 60000 }); await h.frames(4); await h.shot('2-hero-select'); await h.click('begin');
  let s = await h.until((q) => q.phase === 'play' && !q.busy && q.scene === 'village', 'play begins'); const a = await h.frames(3);
  await h.keys(['w']); await h.frames(6); await h.keys([]); const b = await h.frames(4); const moved = Math.hypot(b.x - a.x, b.z - a.z), cam = Math.hypot(b.eye.x - a.eye.x, b.eye.z - a.eye.z), gap = Math.hypot(b.eye.x - b.x, b.eye.z - b.z);
  h.ok('W makes the hero walk', moved > 60, `${moved.toFixed(0)} units`); h.ok('the camera follows', cam > 30 && gap < 400, `camera moved ${cam.toFixed(0)}, trails by ${gap.toFixed(0)}`); await h.shot('3-walk');
  const c = await h.frames(1); await h.keys(['d']); await h.frames(5); await h.keys([]); const d = await h.frames(1); h.ok('turning sideways changes heading', Math.abs(Math.atan2(Math.sin(d.yaw - c.yaw), Math.cos(d.yaw - c.yaw))) > 0.5);
};
