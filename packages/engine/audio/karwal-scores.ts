import type { Score } from './scores';
/**
 * One tune runs through the whole story: Deepo's. It is new, written for this game in a pahadi colour (D, no fourth on the
 * way up, a flat seventh when it aches). At the fire it is a dance; in the photograph it is slow; in the cab at night only
 * its first four notes are left; at the charpai it is played to the end for the first time.
 */
const g = (s: string) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : x));
const w = (n: number, s: string) => g(s).flatMap((x) => (x === null ? Array(n).fill(null) : x === '-' ? Array(n).fill('-') : [x, ...Array(n - 1).fill('-')])) as (string | null)[];
const arp = (chords: string, pat: number[]) => chords.split('|').flatMap((c) => { const n = c.trim().split(/\s+/); return pat.map((i) => (i < 0 ? null : n[i % n.length])); });
const rest = (bars: number): null[] => Array(bars * 16).fill(null);
export const DEEPO = 'A4 - B4 D5 - B4 A4 - F#4 - A4 B4 A4 - - . D5 - E5 F#5 E5 D5 B4 - A4 - B4 D5 B4 - - . F#5 - E5 D5 E5 - B4 - D5 - B4 A4 F#4 - - . E4 - F#4 A4 B4 - A4 F#4 D4 - - - - - - .';
/** The answer: the same steps with the flat seventh. It is only heard once somebody has been told. */
export const ANSWER = 'D5 - - C5 B4 - A4 - B4 - G4 A4 F#4 - - . A4 - C5 B4 A4 - F#4 - E4 - F#4 G4 A4 - - . D5 - E5 F#5 A5 - F#5 E5 D5 - E5 C5 B4 - - . A4 - B4 D5 B4 A4 F#4 E4 D4 - - - - - - .';
const HALF = 'D3 A3 D4 F#4|B2 F#3 B3 D4|G2 D3 G3 B3|A2 E3 A3 C#4|D3 A3 D4 F#4|B2 F#3 B3 D4|G2 D3 A3 B3|D3 A3 D4 A4', PLUCK = [0, -1, 1, -1, 2, -1, 3, -1, 2, -1, 1, -1, 3, -1, 2, -1];
const KEHERWA = g('d . b . n . i n i . n . b . n i'), CHAAL = g('d . n n . n d . d . n n . n d n d . n n . n d . b n . n n . n i');
export const KARWAL_SCORES: Record<string, Score> = {
  karwal: { bpm: 80, wet: 0.42, parts: [
    { inst: 'algoza', gain: 0.075, notes: [...w(2, DEEPO), ...rest(4), ...w(2, ANSWER), ...rest(4)] },
    { inst: 'harp', gain: 0.062, notes: arp(HALF, PLUCK) }, { inst: 'pad', gain: 0.02, notes: w(16, 'D3+A3 B2+F#3 G2+D3 A2+E3 D3+A3 B2+F#3 G2+D3 D3+A3') },
    { inst: 'tumbi', gain: 0.022, notes: [...rest(8), ...arp('D4 A4|D4 A4|D4 A4|D4 A4', [0, -1, -1, 1, -1, -1, 0, -1, -1, 1, -1, -1, 0, -1, 1, -1])] }] },
  lohri: { bpm: 104, wet: 0.3, parts: [
    { inst: 'dhol', gain: 0.24, swing: 0.22, notes: KEHERWA }, { inst: 'tumbi', gain: 0.05, swing: 0.22, notes: arp('D4 F#4 A4 B4|D4 F#4 A4 B4|D4 E4 A4 B4|D4 F#4 A4 D5', [0, -1, 0, 2, -1, 3, 2, -1, 1, -1, 0, 1, -1, 2, 0, -1]) },
    { inst: 'algoza', gain: 0.07, swing: 0.1, notes: [...rest(4), ...w(1, DEEPO), ...w(1, DEEPO), ...rest(4), ...w(1, ANSWER), ...w(1, DEEPO)] }, { inst: 'pad', gain: 0.02, notes: w(32, 'D3+A3 G2+D3 A2+E3 D3+A3') }] },
  mela: { bpm: 122, wet: 0.24, parts: [
    { inst: 'dhol', gain: 0.30, swing: 0.24, notes: CHAAL }, { inst: 'tumbi', gain: 0.06, swing: 0.24, notes: arp('A4 D5 E5 F#5|A4 D5 E5 F#5|G4 D5 E5 B4|A4 D5 E5 C5', [0, -1, 1, 1, -1, 2, 3, -1, 2, -1, 1, 2, -1, 1, 0, -1]) },
    { inst: 'algoza', gain: 0.062, notes: [...rest(8), ...w(1, ANSWER), ...w(1, DEEPO), ...w(1, ANSWER), ...w(1, DEEPO)] }, { inst: 'bass', gain: 0.12, notes: arp('D2 A2|D2 A2|G2 D3|A2 E2', [0, -1, -1, 0, -1, -1, 1, -1, 0, -1, -1, 0, -1, 1, -1, -1]) }] },
  memory: { bpm: 60, wet: 0.62, parts: [
    { inst: 'harp', gain: 0.10, notes: [...w(2, DEEPO), ...w(2, ANSWER)] }, { inst: 'pad', gain: 0.03, notes: w(16, 'D3+A3 B2+F#3 G2+D3 A2+E3 D3+F#3 G2+B2 E2+B2 D3+A3') }, { inst: 'flute', gain: 0.03, notes: [...rest(8), ...w(16, 'F#5 D5 E5 C5 F#5 G5 E5 D5')] }] },
  city: { bpm: 74, wet: 0.5, parts: [
    { inst: 'pad', gain: 0.034, notes: w(32, 'B2+F#3 G2+D3 E2+B2 F#2+C#3') }, { inst: 'bass', gain: 0.12, notes: arp('B2 F#2|B2 D3|G2 D2|G2 B2|E2 B2|E2 G2|F#2 C#3|F#2 A2', [0, -1, -1, -1, -1, -1, 0, -1, -1, -1, 1, -1, -1, -1, -1, -1]) },
    { inst: 'harp', gain: 0.055, notes: [...w(2, 'A4 - B4 D5 - - - - . . . . . . . .'), ...rest(2), ...w(2, 'A4 - B4 D5 - - F#5 - E5 - - - . . . .'), ...rest(2)] }, { inst: 'drum', gain: 0.07, swing: 0.2, notes: g('k . h . . . h . . . h . s . h .') }, { inst: 'tumbi', gain: 0.014, notes: [...rest(4), ...arp('B4 F#4|B4 F#4', [0, -1, -1, 1, -1, -1, 0, -1, -1, -1, 1, -1, -1, -1, -1, -1]), ...rest(2)] }] },
  last: { bpm: 56, wet: 0.6, parts: [
    { inst: 'pad', gain: 0.03, notes: w(32, 'D3+A3 G2+D3 B2+F#3 A2+E3') }, { inst: 'harp', gain: 0.05, notes: [...w(2, 'A4 - B4 D5 - - - - . . . . . . . . F#4 - A4 B4 - - - - . . . . . . . .'), ...rest(4)] }, { inst: 'algoza', gain: 0.03, notes: [...rest(8), ...w(2, DEEPO)] }] },
  home: { bpm: 72, wet: 0.5, parts: [
    { inst: 'algoza', gain: 0.08, notes: [...w(2, DEEPO), ...w(2, ANSWER)] }, { inst: 'string', gain: 0.035, notes: [...w(8, 'D4 F#4 D4 B3 G3 B3 A3 C#4 D4 A4 B4 F#4 G4 F#4 E4 D4')] }, { inst: 'harp', gain: 0.075, notes: arp(HALF, PLUCK) }, { inst: 'bass', gain: 0.09, notes: w(8, 'D2 A2 B2 F#2 G2 D2 A2 E2 D2 A2 B2 F#2 G2 A2 D2 D2') }, { inst: 'dhol', gain: 0.07, swing: 0.15, notes: [...rest(8), ...KEHERWA, ...KEHERWA, ...KEHERWA, ...KEHERWA, ...KEHERWA, ...KEHERWA, ...KEHERWA, ...KEHERWA] }] },
};

