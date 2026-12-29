import { describe, expect, it, vi } from 'vitest';
import { photo } from '@web/lib/memories';
import { mend } from '@gameplay/papa/stage';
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

describe('checkpoint recovery', () => {
  const a = 'ocarina-engine/save/0/a', b = 'ocarina-engine/save/0/b';
  it('rejects stale saves and erasures without interfering with independent slots', () => {
    const kv = new MemoryStore(), first = new SaveStore(kv), second = new SaveStore(kv);
    first.write(0, old);
    expect(second.read(0)).toEqual(old);
    expect(second.write(0, recent)).toBe(true);
    expect(first.erase(0)).toBe(false);
    expect(first.write(0, old)).toBe(false);
    expect(first.problem).toBe('changed');
    expect(first.write(1, old)).toBe(true);
    expect(first.read(0)).toEqual(recent);
    expect(second.erase(0)).toBe(true);
    expect(first.write(0, recent)).toBe(false);
    expect(first.read(0)).toBeNull();
    expect(first.state(0)).toBe('empty');
    expect(first.write(0, recent)).toBe(true);
  });

  it('does not let a stale Begin button replace a new journey', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    expect(s.read(0)).toBeNull();
    new SaveStore(kv).write(0, old);
    expect(s.unchanged(0)).toBe(false);
    expect(s.write(0, recent)).toBe(false);
    expect(s.read(0)).toEqual(old);
    expect(s.write(0, recent)).toBe(true);
  });

  it('allows retry after a temporary quota error and only warns once per failure', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv), notices: string[] = [];
    s.onProblem = (issue) => notices.push(issue);
    const write = kv.setItem.bind(kv);
    s.write(0, old);
    kv.setItem = () => { throw new Error('full'); };
    expect(s.write(0, recent)).toBe(false);
    expect(s.write(0, recent)).toBe(false);
    expect(notices).toEqual(['storage']);
    expect(new SaveStore(kv).read(0)).toEqual(old);
    kv.setItem = write;
    expect(s.write(0, recent)).toBe(true);
    expect(s.problem).toBeNull();
    expect(new SaveStore(kv).read(0)).toEqual(recent);
  });

  it('continues the latest committed save when only the backup ran out of space', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv), write = kv.setItem.bind(kv);
    s.write(0, old);
    s.write(1, old);
    kv.setItem = (key, value) => { if (key === b) throw new Error('full'); write(key, value); };
    expect(s.write(0, recent)).toBe(true);
    expect(s.problem).toBe('backup');
    expect(new SaveStore(kv).read(0)).toEqual(recent);
    expect(resume(new SaveStore(kv))).toBe(0);
    kv.setItem = write;
    expect(s.write(0, recent)).toBe(true);
    expect(s.problem).toBeNull();
    expect(kv.getItem(a)).toEqual(kv.getItem(b));
  });

  it('opens an independently readable backup without repairing over a denied read', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv), read = kv.getItem.bind(kv);
    s.write(0, recent);
    kv.setItem(a, 'inaccessible');
    kv.getItem = (key) => { if (key === a) throw new Error('blocked'); return read(key); };
    expect(s.read(0)).toEqual(recent);
    expect(s.state(0)).toBe('unavailable');
    expect(s.write(0, old)).toBe(false);
    expect(s.erase(0)).toBe(false);
    expect(read(a)).toBe('inaccessible');
  });

  it('reserves damaged journeys until explicitly erased', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    kv.setItem(a, 'corrupt'); kv.setItem(b, 'corrupt');
    expect(s.read(0)).toBeNull();
    expect(s.state(0)).toBe('damaged');
    expect(s.write(0, recent)).toBe(false);
    expect(kv.getItem(a)).toBe('corrupt');
    expect(s.erase(0)).toBe(true);
    expect(s.write(0, recent)).toBe(true);
  });

  it('uses a safe backup when a checksummed record would break the scene or HUD', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    s.write(0, old);
    const backup = kv.getItem(b)!;
    for (const bad of [{ scene: null }, { spawn: 'constructor' }, { items: {} }, { flags: { quest: 7 } },
      { keys: null }, { gateWalks: [[0, 0, 'bad']] }, { scene: 'gate-light', spawn: '-1' }]) {
      s.write(0, { ...recent, ...bad } as never);
      kv.setItem(b, backup);
      expect(s.read(0)).toEqual(old);
      expect(kv.getItem(a)).toBe(backup);
    }
  });

  it('never downgrades a newer format by copying an older backup over it', () => {
    const kv = new MemoryStore(), s = new SaveStore(kv);
    s.write(0, old);
    const backup = kv.getItem(b)!;
    s.write(0, { ...recent, v: 4 } as never);
    const newer = kv.getItem(a);
    kv.setItem(b, backup);
    expect(s.read(0)).toBeNull();
    expect(s.state(0)).toBe('damaged');
    expect(s.write(0, old)).toBe(false);
    expect(kv.getItem(a)).toBe(newer);
  });
});


it('keeps personal photographs with the original playthrough during recovery', () => {
  const kv = new MemoryStore(), id = 'p-mustard', key = 'ocarina-engine/photo/0/' + id;
  vi.stubGlobal('localStorage', kv);
  try {
    const original = 'data:image/webp;base64,AAAA', replacement = 'data:image/webp;base64,BBBB';
    kv.setItem(key, original);
    photo.open(0, [id]);
    kv.setItem(key, replacement);
    photo.copy(0, 1);
    expect(kv.getItem(key)).toBe(replacement);
    photo.open(1, [id]);
    expect(photo.get(1, id)).toBe(original);
    photo.clear(1);
    expect(photo.get(1, id)).toBeNull();
    expect(kv.getItem('ocarina-engine/photo/1/' + id)).toBeNull();
    expect(kv.getItem(key)).toBe(replacement);
    photo.open(0, []);
    expect(photo.get(0, id)).toBeNull();
  } finally { vi.unstubAllGlobals(); }
});

it('resumes a save at the fire during a fade without leaving the campaign controls behind', () => {
  const s = newCampaign();
  s.papa!.back = ['k-lohri', 'fire'];
  expect(mend(s, { 'k-lohri': {} }).papa!.back).toBeUndefined();
});

it('returns to the village when a post-story save interrupted leaving the winter tale', () => {
  const s = newCampaign();
  s.scene = 'hollow';
  s.papa!.ch = 9;
  s.papa!.back = ['k-lohri', 'after'];
  expect(mend(s, { hollow: {} }).scene).toBe('hollow');
  delete s.papa!.back;
  expect(mend(s, { hollow: {} })).toMatchObject({ scene: 'k-lohri', spawn: 'after' });
});
