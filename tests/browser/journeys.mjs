// A fresh browser context, never an existing player's saves.
export const view = { w: 844, h: 390, touch: true };
const scenes = ['k-lohri', 'k-then', 'gate-court', 'k-then', 'k-leave', 'k-cab', 'k-return', 'k-last'];

export default async (h) => {
  const { page, open, ready } = h;
  const controls = (id) => page.getByTestId(id);
  const atRest = () => page.waitForFunction(() => {
    const s = window.game;
    return s?.world?.ready && s.game.phase === 'play' && !s.game.paused;
  }, null, { timeout: 90000 });
  const activeSlot = () => page.evaluate(() => window.game.game.slot);
  await open('?debug&q=probe');
  await ready();
  // A shortcut installed during a review must still open the normal game, without debug flags.
  const home = await page.evaluate(async () => {
    const link = document.querySelector('link[rel="manifest"]');
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    const meta = (name) => document.querySelector(`meta[name="${name}"]`)?.content;
    const manifest = await (await fetch(link.href)).json();
    const icons = [{ src: apple.href, sizes: '180x180' }, ...manifest.icons];
    const sizes = await Promise.all(icons.map(async ({ src, sizes }) => {
      const image = new Image();
      image.src = new URL(src, link.href).href;
      await image.decode();
      return sizes === `${image.naturalWidth}x${image.naturalHeight}`;
    }));
    return {
      app: manifest.display === 'standalone' && meta('apple-mobile-web-app-capable') === 'yes'
        && meta('apple-mobile-web-app-title') === 'Papa',
      launch: new URL(manifest.start_url, link.href).href,
      icons: sizes.every(Boolean),
    };
  });
  h.ok('Home Screen launches Papa standalone at the title', home.app && home.launch === h.base, home.launch);
  h.ok('the Apple touch icon and manifest icons decode at their declared sizes', home.icons);
  await controls('begin').tap();
  await atRest();
  await h.ticks(45);
  const menu = page.getByRole('button', { name: 'Menu', exact: true });
  const close = page.getByRole('button', { name: 'Save and close' });
  await menu.tap();
  await controls('save').tap();
  h.ok('tap saves in landscape', await controls('save').innerText() === 'Saved');
  await close.tap();
  await controls('new').tap();
  await controls('slot-1').tap();
  await atRest();
  await menu.tap();
  await close.tap();
  await page.reload();
  await ready();
  await controls('continue').tap();
  await atRest();
  h.ok('Continue after a cold load opens the newest journey', await activeSlot() === 1);
  await menu.tap();
  await close.tap();
  await controls('new').tap();
  await page.getByRole('button', { name: 'Erase', exact: true }).last().tap();
  await page.getByRole('button', { name: 'Erase for good' }).tap();
  await controls('slot-1').waitFor({ state: 'visible' });
  h.ok('the empty slot appears immediately and the other journey remains', await controls('slot-0').count() === 0);

  // Read-only chapter entry points exercise actual scene construction, not just the chapter array.
  for (const [index, expected] of scenes.entries()) {
    const ch = index + 1;
    await open('?debug&q=probe&papa=' + ch + '.0');
    await atRest();
    const scene = (await h.look()).scene;
    h.ok('chapter ' + ch + ' loads with a touch menu', scene === expected && await menu.isVisible(), scene);
  }
  // A controlled dialogue fixture stresses the real touch pad and the live choice callback.
  await open('?debug&q=probe&papa=1.0');
  await atRest();
  await page.evaluate(() => {
    window.game.game.dialogue.start([{ text: 'Choose a reply', pa: 'ਕੀ ਕਰੋਗੇ?',
      choices: Array.from({length:5}, (_,i) => ({
        label: 'Reply ' + (i+1), pa: 'ਇੱਕ ਗੱਲ ਹੋਰ', do: () => { window.selectedReply = i+1; }
      })) }]);
  });
  const reply = page.getByRole('button', { name: /Reply 5/ });
  await reply.tap({ timeout: 30000 });
  await h.frames(5);
  h.ok('the fifth answer wins through the touch overlay', await page.evaluate(() => window.selectedReply === 5));
};
