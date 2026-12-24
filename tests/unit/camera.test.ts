import { beforeAll, describe, expect, it } from 'vitest';
import { angleDelta, deg } from '@engine/core/math';
import { FOLLOW_KEYS } from '@engine/camera/camera';
import { init, lab, makeInput } from './harness';

beforeAll(init);
const run = (x: number, y: number, ticks: number, follow: number, lookX = 0) => {
  const g = lab(); g.camera.follow = follow; for (let i = 0; i < 20; i++) g.step(makeInput(0, 0));
  let turned = 0, last = g.camera.cur.yaw, len = 0, p = { ...g.player.pos }, worst = 0;
  for (let i = 0; i < ticks; i++) { g.step({ ...makeInput(x, y), lookX: i === 0 ? lookX : 0 }); const d = angleDelta(last, g.camera.cur.yaw); turned += d; worst = Math.max(worst, Math.abs(d)); last = g.camera.cur.yaw; len += Math.hypot(g.player.pos.x - p.x, g.player.pos.z - p.z); p = { ...g.player.pos }; }
  return { g, turned: Math.abs(turned), perSecond: (Math.abs(turned) / deg(1) / ticks) * 20, radius: len / Math.abs(turned), worst };
};
describe('follow camera', () => {
  it('stays behind a hero running straight ahead', () => { const r = run(0, 1, 60, 1); expect(r.turned).toBeLessThan(deg(2)); expect(Math.hypot(r.g.camera.cur.at.x - r.g.player.pos.x, r.g.camera.cur.at.z - r.g.player.pos.z)).toBeLessThan(30); });
  it('does not whip round when the hero runs at the lens', () => { for (const f of [1, FOLLOW_KEYS]) { const r = run(0, -1, 30, f); expect(r.worst).toBeLessThan(deg(4)); } });
  it('holding a sideways key runs a broad arc, not a tight spin', () => { const r = run(1, 0, 100, FOLLOW_KEYS); expect(r.perSecond).toBeGreaterThan(30); expect(r.perSecond).toBeLessThan(60); expect(r.radius).toBeGreaterThan(170); });
  it('turns at the rate of the reference for a thumbstick', () => { const r = run(1, 0, 200, 1); expect(r.perSecond).toBeGreaterThan(80); expect(r.perSecond).toBeLessThan(96); });
  it('does not turn at all within 30 degrees of the lens', () => { const a = Math.PI - deg(28), r = run(Math.sin(a), Math.cos(a), 20, 1); expect(r.turned).toBeLessThan(deg(3)); });
  it('leaves the view alone for a moment after the player looks around', () => { const r = run(0, 1, 20, 1, 0.8); expect(Math.abs(r.turned - 0.8)).toBeLessThan(deg(2)); });
});
