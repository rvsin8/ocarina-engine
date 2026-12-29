// For every spoken line of a recorded run, how much of the speaker's face does the player see? Heads are read from the drawn figures,
// not from what the camera believes about them.
//   npx tsx tools/papa/record.ts run.json 0 36        (a run that stays on every line for 36 ticks)
//   node tools/papa/faces.mjs run.json out.json [WxH] [a chapter, or nothing for all]
// Each line is drawn four times: with and without the speaker, and the speaker alone with and without. What differs is the speaker,
// so the share of the head that nothing covers can be counted in pixels, whatever is in front of it: a wall, a tree, another person.
import { launch } from '../preview/play.mjs'; import { readFile, writeFile, mkdir } from 'node:fs/promises';
const [, , file, out, size = '640x360', only = '', shots = ''] = process.argv, run = JSON.parse(await readFile(file)), [w, h] = size.split('x').map(Number);
const k = await launch({ w, h }), { page } = k; page.setDefaultTimeout(0); await k.open('?debug&q=low'); await k.ready(300000);
await page.evaluate(() => { window.game.realFrame = window.game.frame.bind(window.game); window.game.frame = () => {}; }); await page.click('[data-testid="begin"]');
await page.evaluate(({ tape }) => {
  const s = window.game, draw = s.realFrame, f = (window.film = { at: 0 }), inp = (r) => ({ x: r[0], y: r[1], mag: r[2], angle: r[3], held: r[4], pressed: r[5], released: r[6], lookX: r[7], lookY: r[8] }), none = inp([0, 0, 0, 0, 0, 0, 0, 0, 0]);
  f.tick = (n) => { for (let i = 0; i < n; i++) { s.game.camera.follow = 0.6; s.game.step(f.at < tape.length ? inp(tape[f.at]) : none); f.at++; } };
  f.draw = (dt) => { const g = s.game, was = g.frame; g.frame = () => 1; s.adapt = () => {}; s.latch.clear(); s.touch.clear(); try { draw(dt); } finally { g.frame = was; } };
  f.ff = (to) => { while (f.at < to) { f.tick(Math.min(200, to - f.at)); if (f.at < to - 400) s.game.events.drain(); } };
  f.look = () => {
    const wd = s.world, g = s.game, d = wd.direction, l = g.dialogue.line; if (!l) return { none: 'no line' };
    const part = [...d.parts.values()].find((p) => p.speaking); if (!part) return { none: 'nobody is shown speaking', who: l.who, focus: l.focus ?? '' };
    const all = [...g.actors.all(), g.player], actor = all.find((a) => a.id === part.actor), view = wd.views.live.get(part.actor), root = view?.v?.root; if (!root) return { none: 'no figure ' + Object.keys(view ?? {}).join() };
    const cam = wd.camera, gl = wd.gl, c = gl.getContext(), W = c.drawingBufferWidth, H = c.drawingBufferHeight, P = cam.position.clone();
    head = (e) => { const l = e?.v?.root?.getObjectByName?.('lids'); return l ? l.getWorldPosition(P.clone()) : null; }, eyes = head(view), away = cam.position.distanceTo(eyes), half = Math.tan((cam.fov * Math.PI) / 360), at = eyes.clone().project(cam), px = (9 / (away * half)) * (H / 2), cx = (at.x * 0.5 + 0.5) * W, cy = (at.y * 0.5 + 0.5) * H;
    const res = { who: l.who, focus: l.focus ?? '', x: +at.x.toFixed(2), y: +at.y.toFixed(2), size: +(px * 2 / H).toFixed(3), far: Math.round(away), turned: Math.round(Math.abs(((Math.atan2(cam.position.x - eyes.x, cam.position.z - eyes.z) - part.yaw) * 180 / Math.PI + 540) % 360 - 180)) };
    if (at.z > 1 || Math.abs(at.x) > 1.05 || Math.abs(at.y) > 1.05) return { ...res, seen: 0, off: true };
    const x0 = Math.max(0, Math.floor(cx - px)), y0 = Math.max(0, Math.floor(cy - px)), x1 = Math.min(W, Math.ceil(cx + px)), y1 = Math.min(H, Math.ceil(cy + px)), bw = x1 - x0, bh = y1 - y0, whole = (2 * px) * (2 * px);
    const read = () => { gl.setRenderTarget(null); gl.render(wd.scene, cam); const b = new Uint8Array(bw * bh * 4); c.readPixels(x0, y0, bw, bh, c.RGBA, c.UNSIGNED_BYTE, b); return b; }, differ = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 9) n++; return n; };
    const auto = gl.shadowMap.autoUpdate; gl.shadowMap.autoUpdate = false; const on = read(); root.visible = false; const offB = read(); root.visible = true;
    const hid = []; for (const o of wd.scene.children) { let has = false; o.traverse((q) => { if (q === root) has = true; }); if (!has && !o.isLight) { if (o.visible) hid.push(o); o.visible = false; } } const sib = root.parent.children.filter((q) => q !== root && q.visible); sib.forEach((q) => { q.visible = false; });
    const bg = wd.scene.background; wd.scene.background = null; const alone = read(); root.visible = false; const empty = read(); root.visible = true; wd.scene.background = bg; hid.forEach((o) => { o.visible = true; }); sib.forEach((q) => { q.visible = true; }); gl.shadowMap.autoUpdate = auto;
    const full = differ(alone, empty), shown = Math.min(full, differ(on, offB)); res.seen = full ? +(shown / full).toFixed(2) : 0; res.cropped = +(1 - (bw * bh) / whole).toFixed(2); res.key = d.key;
    // Anybody else standing in the picture with the head above its top edge?
    res.headless = 0; for (const a of all) { if (a === actor || !a.view || a.view.hidden || !/^cast\//.test(a.view.model)) continue; const top = head(wd.views.live.get(a.id)); if (!top || top.y - a.pos.y < 20) continue; const dd = cam.position.distanceTo(top); if (dd > away * 1.6) continue; const chest = top.clone(); chest.y -= 20; chest.project(cam); const q = top.project(cam); if (chest.z < 1 && Math.abs(chest.x) < 1.05 && Math.abs(chest.y) < 1 && q.y > 1.02) res.headless++; }
    return res;
  };
}, { tape: run.tape });
const cdp = await k.ctx.newCDPSession(page), ff = async (to) => { for (;;) { const at = await page.evaluate((n) => { window.film.ff(Math.min(n, window.film.at + 5000)); return window.film.at; }, to); await cdp.send('HeapProfiler.collectGarbage'); if (at >= to) return; } };
const settle = async () => { for (let i = 0; i < 400; i++) { const ok = await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => { window.film.draw(0.1); r(window.game.world.ready && !window.game.artBusy); }))); if (ok && i > 1) return; await page.waitForTimeout(20); } };
const rows = [], lines = run.script.filter(([, w, , t]) => t && (!only || w.startsWith(only + '.'))); if (shots) await mkdir(shots, { recursive: true }); let scene = '';
for (const [t, where, who, text] of lines) {
  if (t + 1 < await page.evaluate(() => window.film.at)) continue; await ff(t + 1); const now = await page.evaluate(() => window.game.game.sceneId); if (now !== scene) { await settle(); scene = now; }
  await page.evaluate(() => { window.film.draw(0.3); window.film.tick(14); window.film.draw(0.5); window.film.tick(14); window.film.draw(0.25); }); const r = await page.evaluate(() => window.film.look()); rows.push({ t, where, who, text, ...r });
  if (shots) { await page.evaluate(() => window.film.draw(0.01)); await page.screenshot({ path: `${shots}/${t}.jpg`, type: 'jpeg', quality: 70 }); }
  if (rows.length % 20 === 0) console.log(rows.length, 'of', lines.length);
}
await writeFile(out, JSON.stringify(rows)); console.log(rows.length, 'lines'); await k.close();
