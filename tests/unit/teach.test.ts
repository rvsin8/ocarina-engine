import { describe, expect, it } from 'vitest';
import { Teacher, type Seen } from '@web/lib/teach';
const base: Seen = { tick: 0, first: true, free: true, pos: { x: 0, z: 0 }, yaw: 0, goal: { x: 4000, z: 0 }, key: '1.0', whistled: false };
describe('first steps', () => {
  it('says how to walk, then how to look, then leaves you alone', () => {
    const t = new Teacher(), said: string[] = []; for (let i = 0; i < 400; i++) said.push(t.see({ ...base, tick: i, pos: { x: i < 60 ? 0 : (i - 60) * 5, z: 0 }, yaw: i < 130 ? 0 : (i - 130) * 0.03 }));
    expect(said[10]).toBe(''); expect(said[40]).toBe('walk'); expect(said[120]).toBe('look'); expect(said[300]).toBe(''); expect(said.lastIndexOf('walk')).toBeLessThan(said.indexOf('look'));
  });
  it('is silent while someone is talking', () => { const t = new Teacher(); for (let i = 0; i < 300; i++) expect(t.see({ ...base, tick: i, free: false })).toBe(''); });
  it('offers the sparrow only to someone getting nowhere', () => {
    const go = (x: (i: number) => number, whistled = () => false) => { const t = new Teacher(); let n = 0; for (let i = 0; i < 4000; i++) if (t.see({ ...base, first: false, tick: i, pos: { x: x(i), z: 0 }, whistled: whistled() }) === 'lost') n++; return n; };
    expect(go((i) => Math.min(3900, i * 2))).toBe(0); const lost = go((i) => Math.sin(i / 40) * 90); expect(lost).toBeGreaterThan(150); expect(lost).toBeLessThan(700); expect(go((i) => Math.sin(i / 40) * 90, () => true)).toBe(0);
  });
});
