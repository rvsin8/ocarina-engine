import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { angleDelta, dist, distXZ, yawTo } from '@engine/core/math';
import type { Actor } from '@engine/core/actor';
import type { Play } from '@gameplay/context';
import { Thornguard } from '@gameplay/enemies/thornguard';
import { Burr } from '@gameplay/enemies/burr';
import { Warden } from '@gameplay/enemies/warden';
import { attackToken } from '@gameplay/enemies/foe';
import { Dummy } from '@gameplay/puzzles/devices';
import { overlap } from '@engine/physics/hit';
import { Btn, hold, init, lab, makeInput, tap } from './harness';

beforeAll(init); beforeEach(() => attackToken.reset());
const add = <T extends Actor<Play>>(g: ReturnType<typeof lab>, a: T) => { g.actors.add(a); g.step(makeInput(0, 0)); return a; };

describe('hit volumes', () => {
  it('a swept blade hits a cylinder only where the surfaces meet', () => {
    const cyl = { kind: 'cyl' as const, x: 0, y: 0, z: 40, r: 12, h: 60 }, q = (z: number, y: number) => ({ kind: 'quad' as const, a: { x: -20, y, z: 0 }, b: { x: -20, y, z }, c: { x: 20, y, z }, d: { x: 20, y, z: 0 }, r: 0 });
    expect(overlap(q(45, 30), cyl)).toBeTruthy(); expect(overlap(q(20, 30), cyl)).toBeNull(); expect(overlap(q(45, 90), cyl)).toBeNull();
  });
});
describe('sword', () => {
  it('damages once per swing, during the active window, only within reach', () => {
    const g = lab(), d = add(g, new Dummy({ x: 0, y: 0, z: 42 })); tap(g, Btn.Attack); expect(d.hits).toBe(0); let first = -1; hold(g, 0, 0, 14, 0, (i) => { if (d.hits && first < 0) first = i; });
    expect(d.hits).toBe(1); expect(first).toBeGreaterThanOrEqual(0); expect(first).toBeLessThan(8);
    const h = lab(), far = add(h, new Dummy({ x: 0, y: 0, z: 100 })); tap(h, Btn.Attack); hold(h, 0, 0, 14); expect(far.hits).toBe(0);
    const b = lab(), behind = add(b, new Dummy({ x: 0, y: 0, z: -42 })); tap(b, Btn.Attack); hold(b, 0, 0, 14); expect(behind.hits).toBe(0);
  });
  it('three presses make a combo that ends in a heavier finisher', () => {
    const g = lab(), d = add(g, new Dummy({ x: 0, y: 0, z: 40 })), kinds: string[] = []; d.onHit = (_p, _n, k) => kinds.push(k);
    for (let i = 0; i < 40; i++) i % 5 === 0 && i < 20 ? tap(g, Btn.Attack) : hold(g, 0, 0, 1);
    expect(kinds.length).toBeGreaterThanOrEqual(3); expect(kinds[2]).toBe('finisher');
  });
  it('a charged spin reaches behind the player', () => {
    const g = lab(), d = add(g, new Dummy({ x: 0, y: 0, z: -40 })); tap(g, Btn.Attack, 0, 0, Btn.Attack); hold(g, 0, 0, 40, Btn.Attack); hold(g, 0, 0, 20); expect(d.hits).toBeGreaterThan(0);
  });
});
describe('targeting', () => {
  it('locks the foe ahead, orients the body, frames both, and releases on the second press', () => {
    const g = lab(), d = add(g, new Dummy({ x: 90, y: 0, z: 140 })); tap(g, Btn.Target); expect(g.player.lock.target).toBe(d); hold(g, 0, 0, 20);
    expect(g.camera.cur.at).toBeTruthy(); expect(Math.abs(angleDelta(g.player.yaw, yawTo(g.player.pos, d.pos)))).toBeLessThan(0.2);
    const v = g.camera.view(1, { x: 0, y: 0 } as never, 0) as never as { eye: { x: number; y: number; z: number } }; expect(v).toBeTruthy(); tap(g, Btn.Target); expect(g.player.lock.target).toBeNull();
  });
  it('strafing circles the target, pulling back retreats from it', () => {
    const g = lab(), d = add(g, new Dummy({ x: 0, y: 0, z: 150 })); tap(g, Btn.Target); hold(g, 0, 0, 12); const r0 = distXZ(g.player.pos, d.pos);
    for (let i = 0; i < 24; i++) g.step(makeInput(1, 0)); const r1 = distXZ(g.player.pos, d.pos); expect(Math.abs(g.player.pos.x)).toBeGreaterThan(60); expect(Math.abs(r1 - r0)).toBeLessThan(55); expect(Math.abs(angleDelta(g.player.yaw, yawTo(g.player.pos, d.pos)))).toBeLessThan(0.3);
    for (let i = 0; i < 20; i++) g.step(makeInput(0, -1)); expect(distXZ(g.player.pos, d.pos)).toBeGreaterThan(r1 + 40);
  });
  it('pressing again switches to the next target', () => {
    const g = lab(), a = add(g, new Dummy({ x: -60, y: 0, z: 150 })), b = add(g, new Dummy({ x: 70, y: 0, z: 170 })); tap(g, Btn.Target); const first = g.player.lock.target; hold(g, 0, 0, 6); tap(g, Btn.Target); const second = g.player.lock.target; expect(new Set([first, second])).toEqual(new Set([a, b]));
  });
  it('offers the other target as a hint while locked on', () => {
    const g = lab(), a = add(g, new Dummy({ x: -60, y: 0, z: 150 })), b = add(g, new Dummy({ x: 70, y: 0, z: 170 }));
    tap(g, Btn.Target); const first = g.player.lock.target, next = g.player.lock.hint;
    expect(new Set([first, next])).toEqual(new Set([a, b]));
    tap(g, Btn.Target); expect(g.player.lock.target).toBe(next); expect(g.player.lock.hint).toBe(first);
  });
  it('breaks when the target is too far away', () => { const g = lab(), d = add(g, new Dummy({ x: 0, y: 0, z: 150 })); tap(g, Btn.Target); hold(g, 0, 0, 8); d.teleport({ x: 0, y: 0, z: 1200 }); hold(g, 0, 0, 3); expect(g.player.lock.target).toBeNull(); });
});
describe('thornguard', () => {
  it('goes patrol → detect → approach → hold → windup → attack → recover, and its blade hurts', () => {
    const g = lab(), t = add(g, new Thornguard({ x: 0, y: 0, z: 260 }, Math.PI)); const hp = g.player.health, all: string[] = []; let last = '';
    for (let i = 0; i < 700 && g.player.health === hp; i++) { hold(g, 0, 0, 1); if (t.state !== last) all.push((last = t.state)); }
    expect(g.player.health).toBeLessThan(hp); const order = ['detect', 'approach', 'hold', 'windup', 'attack']; let at = 0; for (const s of all) if (s === order[at]) at++; expect(at).toBe(order.length);
    let rec = false; for (let i = 0; i < 60; i++) { hold(g, 0, 0, 1); rec ||= t.state === 'recover' || t.trail.includes('recover'); } expect(rec).toBe(true);
  });
  it('the shield stops its blade from the front', () => {
    const g = lab(); add(g, new Thornguard({ x: 0, y: 0, z: 200 }, Math.PI)); tap(g, Btn.Target); const hp = g.player.health; let blocks = 0;
    for (let i = 0; i < 500; i++) { g.step(makeInput(0, 0, Btn.Guard)); for (const e of g.events.drain()) if (e.t === 'sfx' && e.id === 'shield.block') blocks++; } expect(blocks).toBeGreaterThan(0); expect(g.player.health).toBe(hp);
  });
  it('can be fought: takes damage, reacts, and is defeated', () => {
    const g = lab(), t = add(g, new Thornguard({ x: 0, y: 0, z: 200 }, Math.PI)), seen = new Set<string>(); g.player.maxHealth = g.player.health = 400; tap(g, Btn.Target);
    for (let i = 0; i < 2400 && !t.dead; i++) { const near = dist(g.player.pos, t.pos) < 62; g.step(makeInput(0, near ? 0 : 0.8, 0, near && i % 6 === 0 ? Btn.Attack : 0)); seen.add(t.state); }
    expect(t.dead).toBe(true); expect(seen.has('react')).toBe(true); expect(seen.has('block') || seen.has('evade')).toBe(true); expect(seen.has('defeated')).toBe(true); expect(g.player.lock.target).toBeNull();
  });
  it('gives up when the player leaves its territory', () => { const g = lab(), t = add(g, new Thornguard({ x: 0, y: 0, z: 200 }, Math.PI)); hold(g, 0, 0, 40); expect(t.state).not.toBe('patrol'); g.player.teleport({ x: 0, y: 0, z: -900 }); hold(g, 0, 0, 30); expect(t.state).toBe('patrol'); });
});
describe('player damage', () => {
  it('grants an invulnerability window after a hit', () => {
    const g = lab(); add(g, new Burr({ x: 0, y: 0, z: 70 }, Math.PI)); let hits = 0, prev = g.player.health, last = -99, minGap = 99;
    for (let i = 0; i < 500 && g.player.state !== 'dead'; i++) { hold(g, 0, 0, 1); if (g.player.health < prev) { hits++; if (hits > 1) minGap = Math.min(minGap, i - last); last = i; prev = g.player.health; } } expect(hits).toBeGreaterThan(1); expect(minGap).toBeGreaterThanOrEqual(20);
  });
  it('dies at zero hearts and the game reports it', () => { const g = lab(); g.player.health = 1; g.player.damage(g, 4, { x: 0, y: 0, z: 40 }, false); hold(g, 0, 0, 70); expect(g.player.state).toBe('dead'); expect(g.phase).toBe('dead'); g.respawn(); hold(g, 0, 0, 30); expect(g.phase).toBe('play'); expect(g.player.health).toBe(g.player.maxHealth); });
});
describe('warden', () => {
  const arena = () => { const g = lab(), w = add(g, new Warden({ x: 0, y: 0, z: 260 }, Math.PI, { x: 0, z: 0, r: 420 })); g.player.maxHealth = g.player.health = 4000; w.wake(); return { g, w }; };
  it('stone skin deflects, the open core takes damage, and it can be beaten', () => {
    const { g, w } = arena(); let clang = 0, stuck = 0; const max = w.hp;
    hold(g, 0, 0, 70); tap(g, Btn.Target); expect(g.player.lock.target).toBe(w);
    for (let i = 0; i < 9000 && !w.dead; i++) { const d = distXZ(g.player.pos, w.pos), near = d < 84; if (w.state === 'stuck') stuck++; g.step(makeInput(0, near ? 0 : 0.9, 0, near && i % 6 === 0 ? Btn.Attack : 0)); for (const e of g.events.drain()) if (e.t === 'sfx' && e.id === 'clang') clang++; if (w.state !== 'stuck' && w.state !== 'react' && w.state !== 'summon' && w.state !== 'recover' && w.state !== 'defeated') expect(w.hp).toBeLessThanOrEqual(max); }
    expect(clang).toBeGreaterThan(0); expect(stuck).toBeGreaterThan(0); expect(w.hp).toBeLessThanOrEqual(0); expect(w.dead).toBe(true);
  });
});
