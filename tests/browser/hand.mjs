// A pair of hands: real key events in, screen and simulation state out. Nothing here calls into the game.
import { launch } from '../../tools/preview/play.mjs'; import path from 'node:path'; import { fileURLToPath } from 'node:url'; import { mkdir } from 'node:fs/promises';
export const SHOTS = path.join(path.dirname(fileURLToPath(import.meta.url)), 'output');
export async function hand(name, o = {}) {
  await mkdir(SHOTS, { recursive: true }); const k = await launch({ w: 640, h: 360, ...o }), { page } = k, down = new Set(), checks = [];
  const look = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => { const s = window.game, g = s?.game; if (!g) return r(null); const p = g.player, c = g.camera.cur; r({ x: p.pos.x, y: p.pos.y, z: p.pos.z, yaw: p.yaw, state: p.state, hp: p.health, prompt: p.prompt, armed: p.armed, lock: p.lock.target?.type ?? null, cam: c.yaw, eye: { x: c.at.x - Math.sin(c.yaw) * Math.cos(c.pitch) * c.dist, z: c.at.z - Math.cos(c.yaw) * Math.cos(c.pitch) * c.dist }, scene: g.sceneId, phase: g.phase, tick: g.tick, busy: !!g.cutscene, talk: g.dialogue.open, foes: [...g.actors.all()].filter((a) => a.focus?.hostile && !a.dead).map((a) => ({ type: a.type, x: a.pos.x, z: a.pos.z, state: a.state, hp: a.hp, d: Math.hypot(a.pos.x - p.pos.x, a.pos.z - p.pos.z) })).sort((a, b) => a.d - b.d) }); })));
  const keys = async (want) => { for (const x of [...down]) if (!want.includes(x)) { await page.keyboard.up(x); down.delete(x); } for (const x of want) if (!down.has(x)) { await page.keyboard.down(x); down.add(x); } };
  /** Remember every state any enemy passes through, sampled each frame. */
  const watch = () => page.evaluate(() => { const seen = (window.__seen = {}); const f = () => { for (const a of window.game?.game?.actors.all() ?? []) if (a.focus?.hostile) (seen[a.type] ??= {})[a.state] = 1; requestAnimationFrame(f); }; f(); }), states = (t) => page.evaluate((x) => Object.keys(window.__seen?.[x] ?? {}), t);
  const h = {
    watch, states,
    ...k, look, keys, checks,
    ok(what, pass, seen = '') { checks.push({ what, pass: !!pass, seen: String(seen) }); console.log(`${pass ? '  ok  ' : ' FAIL '} ${name}: ${what}${seen === '' ? '' : ` (${seen})`}`); },
    async tap(key) { await page.keyboard.down(key); await look(); await page.keyboard.up(key); return look(); },
    /** At least n drawn frames and n game ticks (ticks stand still in menus, so give up on those after a while). */
    async frames(n) { let s = await look(); const t = s?.tick ?? 0, end = Date.now() + n * 120; for (let i = 1; i < n || ((s?.tick ?? 0) < t + n && Date.now() < end); i++) s = await look(); return s; },
    async until(f, what, max = 120) { const end = Date.now() + max * 100; for (let i = 0; i < max || Date.now() < end; i++) { const s = await look(); if (s && f(s)) return s; } const s = await look(); throw new Error(`never: ${what} ${JSON.stringify(s)?.slice(0, 400)}`); },
    /** Wait for game time, not frames: a fast machine draws several frames per tick. */
    async ticks(n) { let s = await look(); const target = s.tick + n, until = Date.now() + Math.max(60000, n * 1200);
      while (s.tick < target) {
        if (Date.now() > until) throw Error(`Clock stopped at ${s.tick} in ${s.scene}, expected ${target}`);
        s = await look();
      } return s; },
    /** Steer with W A S D relative to the camera, as a person would. */
    async head(s, x, z, extra = []) { const a = Math.atan2(x - s.x, z - s.z) - s.cam, dx = -Math.sin(a), dy = Math.cos(a), w = [...extra]; if (dy > 0.38) w.push('w'); if (dy < -0.38) w.push('s'); if (dx > 0.38) w.push('d'); if (dx < -0.38) w.push('a'); await keys(w); },
    async go(x, z, tol = 44, max = 160) { const at = (await look()).scene; const end = Date.now() + max * 100; for (let i = 0; i < max || Date.now() < end; i++) { const s = await look(); if (s.scene !== at || Math.hypot(s.x - x, s.z - z) < tol) { await keys([]); return look(); } if (s.busy || s.phase !== 'play') { await keys([]); continue; } await h.head(s, x, z); } await keys([]); throw new Error(`could not walk to ${x},${z}: ${JSON.stringify(await look()).slice(0, 300)}`); },
    async shot(n) { await page.screenshot({ timeout: 120000, path: path.join(SHOTS, `${name}-${n}.png`) }); },
    async click(id) { await page.waitForSelector(`[data-testid="${id}"]`, { timeout: 60000 }); await page.evaluate((i) => document.querySelector(`[data-testid="${i}"]`).click(), id); },
    see: (id) => page.evaluate((i) => document.querySelector(`[data-testid="${i}"]`)?.textContent ?? null, id),
  };
  return h;
}
