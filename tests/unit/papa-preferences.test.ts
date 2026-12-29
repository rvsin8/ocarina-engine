import { expect, it } from 'vitest';
import { DEFAULTS, restoreSettings } from '@web/lib/store';

it('retains each supported preference while rejecting corrupted browser values', () => {
  expect(restoreSettings({
    quality: 'probe', music: Infinity, sfx: -1, text: 'l', sensitivity: 4, subs: 'pa',
    assist: '1', touch: 't', invertY: 'true', calm: 0, extra: 1,
  }, true)).toEqual({ ...DEFAULTS, text: 'l', subs: 'pa', calm: true });
  expect(restoreSettings(null, true)).toEqual({ ...DEFAULTS, calm: true });
});

it('honours an explicit motion preference and legal boundary values', () => {
  const prefs = { ...DEFAULTS, quality: 'high', music: 0, sfx: 1, assist: 0, sensitivity: 2.5, touch: 'off' };
  expect(restoreSettings(prefs, true)).toEqual(prefs);
});
