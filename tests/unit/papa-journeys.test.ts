import { describe, expect, it } from 'vitest';
import { MemoryStore, SaveStore, newCampaign } from '@gameplay/inventory/save';

const old = { ...newCampaign(), ticks: 12_000 };
const recent = { ...newCampaign(), ticks: 50 };
const resume = (s: SaveStore) => s.latest([0, 1, 2].map(i => s.read(i)));

describe('journeys on one device', () => {
  it('continues the last save even when an older journey was longer', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    expect(resume(s)).toBe(-1);
    s.write(0, old);
    s.write(1, recent);
    expect(resume(new SaveStore(kv))).toBe(1);
    s.write(2, recent);
    s.write(1, recent);
    expect(s.erase(1)).toBe(true);
    expect(resume(new SaveStore(kv))).toBe(2);
    expect(s.read(1)).toBeNull();
  });

  it('repairs a backup without making it the last played game', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    s.write(0, old);
    s.write(2, recent);
    kv.setItem('ocarina-engine/save/0/a', 'bad data');
    expect(resume(new SaveStore(kv))).toBe(2);
    expect(kv.getItem('ocarina-engine/save/0/a')).toEqual(kv.getItem('ocarina-engine/save/0/b'));
  });

  it('reads legacy journeys even without readable recency metadata', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    s.write(0, old);
    s.write(2, recent);
    for (const junk of ['x', '{}', '[-1,1.5,"2",99]']) {
      kv.setItem('ocarina-engine/save/recent', junk);
      expect(resume(s)).toBe(0);
    }
    kv.removeItem('ocarina-engine/save/recent');
    expect(resume(s)).toBe(0);
  });

  it('keeps readable saves when writes and deletions are denied', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    s.write(0, old);
    const denied = () => { throw new Error('no space'); };
    kv.setItem = denied;
    kv.removeItem = denied;
    expect(s.write(2, recent)).toBe(false);
    expect(s.erase(0)).toBe(false);
    expect(s.read(0)).toEqual(old);
    expect(resume(s)).toBe(0);
  });
});
