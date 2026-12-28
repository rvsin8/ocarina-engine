import { describe, expect, it } from 'vitest'; import { pacing } from '../../tools/papa/pacing';

describe('pacing', () => {
  // The children in Chapter 1 used to crawl whenever the player got ahead of them. Three of the first five minutes were spent waiting at gates.
  it('never leaves a player standing about, except in the shade in Chapter 5, where that is the point', async () => {
    const { rows, waits } = await pacing(0), idle = rows.reduce((a, r) => a + r.idle, 0), total = rows.reduce((a, r) => a + r.seconds, 0);
    expect(waits.filter((w) => w.seconds > 8 && w.beat !== '5.day').map((w) => `${w.beat}: ${w.seconds.toFixed(0)} s`)).toEqual([]); expect(idle / total).toBeLessThan(0.05);
  }, 240000);
});
