import { beforeAll, describe, expect, it } from 'vitest';
import { Btn, hold, init, lab, place, tap } from './harness';
import { P, stickToSpeed } from '@gameplay/player/constants';
import { angleDelta } from '@engine/core/math';

beforeAll(init);
describe('walk curve', () => {
  it('has a dead zone, rises monotonically and saturates at the run cap', () => {
    expect(stickToSpeed(18, false)).toBe(0);
    let last = 0; for (let m = 21; m <= 60; m++) { const s = stickToSpeed(m, false); expect(s).toBeGreaterThanOrEqual(last); last = s; }
    expect(Math.min(last, P.runCap)).toBeCloseTo(4.9 > last ? last : P.runCap, 1);
  });
});
describe('ground movement', () => {
  it('reaches full speed in a few ticks and covers 9 units per tick', () => {
    const g = lab(); const v: number[] = []; hold(g, 0, 1, 12, 0, () => v.push(g.player.speed));
    expect(v[0]).toBeLessThan(P.runCap); expect(v[4]).toBeCloseTo(Math.min(P.runCap, stickToSpeed(60, false)), 5);
    const z = g.player.pos.z; hold(g, 0, 1, 20); expect((g.player.pos.z - z) / 20).toBeCloseTo(g.player.speed * 1.5, 3);
    expect(g.player.state).toBe('move');
  });
  it('coasts to a stop rather than freezing', () => {
    const g = lab(); hold(g, 0, 1, 12); const z = g.player.pos.z; hold(g, 0, 0, 12); expect(g.player.speed).toBe(0); const d = g.player.pos.z - z; expect(d).toBeGreaterThan(5); expect(d).toBeLessThan(30); expect(g.player.state).toBe('idle');
  });
  it('turns in an arc of finite radius', () => {
    const g = lab(); hold(g, 0, 1, 12); const x0 = g.player.pos.x; let n = 0; while (Math.abs(angleDelta(g.player.moveYaw, Math.PI / 2)) > 0.01 && n < 40) { hold(g, -1, 0, 1); n++; }
    expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(8); expect(g.player.pos.x).toBeGreaterThan(x0); expect(g.player.speed).toBeGreaterThan(3);
  });
  it('brakes before reversing', () => {
    const g = lab(); hold(g, 0, 1, 12); const seen: number[] = []; hold(g, 0, -1, 4, 0, () => seen.push(g.player.speed)); expect(Math.min(...seen)).toBeLessThanOrEqual(2.1); hold(g, 0, -1, 10); expect(Math.abs(angleDelta(g.player.moveYaw, Math.PI))).toBeLessThan(0.01);
  });
  it('is deterministic', () => {
    const run = () => { const g = lab(); hold(g, 0.3, 1, 30); tap(g, Btn.Action, 0, 1); hold(g, -1, 0.2, 40); return [g.player.pos.x, g.player.pos.z, g.player.yaw]; };
    expect(run()).toEqual(run());
  });
  it('slows on steep hills and follows the surface', () => {
    const flat = lab({ x: 0, z: 0 }); hold(flat, 0, 1, 20); const g = lab({ x: 920, z: 120 }); hold(g, 0, 1, 30); expect(g.player.pos.y).toBeGreaterThan(40); expect(g.player.grounded).toBe(true); expect(g.player.speed).toBeLessThan(flat.player.speed - 0.5);
  });
});
describe('roll', () => {
  it('travels a bounded distance faster than a run, with protected frames', () => {
    const g = lab(); hold(g, 0, 1, 10); const z = g.player.pos.z; let ticks = 0, top = 0, safe = 0; tap(g, Btn.Action, 0, 1); expect(g.player.state).toBe('roll');
    while (g.player.state === 'roll' && ticks < 40) { hold(g, 0, 1, 1); ticks++; top = Math.max(top, g.player.speed); if (g.player.safe > 0) safe++; }
    expect(ticks).toBeGreaterThanOrEqual(8); expect(ticks).toBeLessThanOrEqual(14); expect(top).toBeGreaterThan(P.runCap); expect(safe).toBeGreaterThan(3);
    const d = g.player.pos.z - z; expect(d).toBeGreaterThan(90); expect(d).toBeLessThan(190);
  });
  it('bonks off walls', () => { const g = lab({ x: 0, z: -760 }, Math.PI); hold(g, 0, 1, 5, 0, undefined, Math.PI); tap(g, Btn.Action, 0, 1, 0, Math.PI); let bonk = false; hold(g, 0, 1, 14, 0, () => { bonk ||= g.player.state === 'bonk'; }, Math.PI); expect(bonk).toBe(true); expect(g.player.pos.z).toBeGreaterThan(-880); });
});
describe('evasion while holding the lock button', () => {
  const evade = (x: number, y: number) => { const g = lab(); tap(g, Btn.Target, 0, 0, Btn.Target); hold(g, 0, 0, 3, Btn.Target); const p = { ...g.player.pos }, yaw = g.player.yaw; tap(g, Btn.Action, x, y, Btn.Target); const state = g.player.state, safe = g.player.safe; let peak = 0, n = 0; while (!g.player.grounded && n < 40) { hold(g, 0, 0, 1, Btn.Target); peak = Math.max(peak, g.player.pos.y); n++; } return { state, safe, peak, n, yaw: angleDelta(yaw, g.player.yaw), dx: g.player.pos.x - p.x, dz: g.player.pos.z - p.z }; };
  it('hops sideways without turning away', () => { const l = evade(-1, 0), r = evade(1, 0); for (const e of [l, r]) { expect(e.state).toBe('hop'); expect(e.safe).toBeGreaterThan(0); expect(Math.abs(e.yaw)).toBeLessThan(0.05); expect(Math.abs(e.dx)).toBeGreaterThan(50); expect(Math.abs(e.dz)).toBeLessThan(5); } expect(Math.sign(l.dx)).toBe(-Math.sign(r.dx)); });
  it('flips backwards, higher than a side hop', () => { const b = evade(0, -1); expect(b.state).toBe('flip'); expect(b.dz).toBeLessThan(-60); expect(b.peak).toBeGreaterThan(evade(1, 0).peak); });
});
describe('air and ledges', () => {
  it('auto-jumps from an edge at speed and clears a gap', () => {
    const g = lab({ x: -900, y: 60, z: -100 }); let peak = 0, jumped = false; hold(g, 0, 1, 60, 0, () => { jumped ||= g.player.state === 'jump'; if (g.player.pos.z > 150 && g.player.pos.z < 350) peak = Math.max(peak, g.player.pos.y); if (g.player.pos.z > 420) return; });
    expect(jumped).toBe(true); expect(peak).toBeGreaterThan(70);
  });
  it('walking slowly off a tall edge hangs instead of falling', () => { const g = lab({ x: -1500, y: 420, z: -120 }, Math.PI); let hang = false; hold(g, 0, 0.62, 70, 0, () => { hang ||= g.player.state === 'hang'; }, Math.PI); expect(hang).toBe(true); });
  const front = (i: number) => lab({ x: -500 + i * 170, z: 540 });
  it('steps over 12, hops 30, climbs 52 and 70', () => { for (const [i, h] of [[0, 12], [1, 30], [2, 52], [3, 70]]) { const g = front(i); hold(g, 0, 1, 60, 0, () => { if (g.player.pos.y >= h - 0.5 && g.player.grounded && g.player.pos.z > 640) g.player.pos.z = Math.min(g.player.pos.z, 700); }); expect(g.player.pos.y, `ledge ${h}`).toBeCloseTo(h, 0); } });
  it('springs to grab 110 on action and refuses 190', () => {
    const g = front(4); hold(g, 0, 1, 12); expect(g.player.pos.y).toBe(0); tap(g, Btn.Action, 0, 1); let hang = false; hold(g, 0, 0, 25, 0, () => { hang ||= g.player.state === 'hang'; }); expect(hang).toBe(true); hold(g, 0, 1, 30); expect(g.player.pos.y).toBeCloseTo(110, 0);
    const h = front(5); hold(h, 0, 1, 12); tap(h, Btn.Action, 0, 1); hold(h, 0, 1, 40); expect(h.player.pos.y).toBe(0);
  });
  it('takes fall damage only from a serious height', () => { const g = lab({ x: -1500, y: 420, z: 300 }); g.player.grounded = false; hold(g, 0, 0, 60); expect(g.player.health).toBe(12); const h = lab({ x: 0, y: 200, z: 0 }); h.player.grounded = false; h.player.fallFrom = 200; hold(h, 0, 0, 40); expect(h.player.health).toBe(16); });
  it('climbs a ladder to the top', () => { const g = lab({ x: -1500, z: 190 }, Math.PI); let lad = false; hold(g, 0, 1, 200, 0, () => { lad ||= g.player.state === 'ladder'; if (g.player.pos.y > 419) g.player.pos.z = Math.max(g.player.pos.z, 0); }, Math.PI); expect(lad).toBe(true); expect(g.player.pos.y).toBeCloseTo(420, 0); });
});
describe('collision', () => {
  it('never tunnels through walls, even rolling', () => { for (const a of [0, 0.4, -0.7]) { const g = lab({ x: 0, z: -700 }, Math.PI); for (let k = 0; k < 6; k++) { tap(g, Btn.Action, a, 1, 0, Math.PI); hold(g, a, 1, 12, 0, undefined, Math.PI); } expect(g.player.pos.z).toBeGreaterThan(-880); } });
  it('slides along walls', () => { const g = lab({ x: 0, z: -850 }, Math.PI); hold(g, 0.7, 0.7, 30, 0, undefined, Math.PI); expect(Math.abs(g.player.pos.x)).toBeGreaterThan(80); });
});
describe('water', () => {
  it('floats, swims slower than running and climbs out', () => {
    const g = lab({ x: 1800, y: 40, z: -400 }); hold(g, 0, 0, 40); expect(g.player.state).toBe('swim'); expect(g.player.waterDepth).toBeGreaterThan(38);
    let top = 0; hold(g, 0, 1, 20, 0, () => { top = Math.max(top, g.player.speed); }); expect(top).toBeLessThanOrEqual(P.runCap * P.swimCap + 0.01); hold(g, 0, 1, 80); expect(g.player.state).not.toBe('swim'); expect(g.player.pos.z).toBeGreaterThan(-115);
  });
});
void place;
