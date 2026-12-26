// npm run test:browser -- gate. Use the standard Gamepad API entry point,
// so the test covers the application's input latch and real browser bindings.
export default async (h) => {
  const { page } = h;
  await page.addInitScript(() => {
    window.pad = {
      mapping: 'standard',
      connected: true,
      axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false })),
    };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
  });
  await h.open('?scene=longhouse&spawn=portrait&debug&q=probe');
  await h.ready();
  await h.until((s) => s.prompt === 'Remember', 'portrait');
  await h.tap('e');
  await h.until((s) => s.scene === 'gate-court' && s.talk, 'courtyard');
  await h.ready();
  await h.ticks(28);
  h.ok('keyboard opens the question', (await h.see('dialogue'))?.includes('who held the gate?'));
  await h.shot('question');
  await page.evaluate(() => {
    window.pad.buttons[0].pressed = true;
  });
  await h.until((s) => !s.talk, 'dismiss');
  await page.evaluate(() => {
    window.pad.buttons[0].pressed = false;
    window.pad.axes[1] = -1;
  });
  await h.until((s) => s.z < 14, 'reach the plate');
  await page.evaluate(() => {
    window.pad.axes[1] = 0;
  });
  await h.ticks(13);
  const open = () => page.evaluate(() => window.game.game.actors.find((a) => a.type === 'door').view.ch.open);
  h.ok('gamepad steps on the plate', (await open()) > 0.95);
  await h.shot('plate');
  await h.keys(['w']);
  await h.until((s) => s.talk, 'step off');
  await h.keys([]);
  await h.ticks(8);
  h.ok('release shuts the gate', (await open()) === 0);
};
