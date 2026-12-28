import { KARWAL_SCORES } from './karwal-scores';
/** Original tunes as sixteenth-note grids. '-' holds, '.' rests, '+' stacks. */
export interface Part { inst: 'harp' | 'pad' | 'flute' | 'bass' | 'drum' | 'brass' | 'string' | 'tumbi' | 'algoza' | 'dhol'; notes: (string | null)[]; gain: number; swing?: number }
export interface Score { bpm: number; wet?: number; parts: Part[] }
const g = (s: string) => s.trim().split(/\s+/).map((x) => (x === '.' ? null : x));
/** Hold each token for n sixteenths. */
const w = (n: number, s: string) => g(s).flatMap((x) => (x === null ? Array(n).fill(null) : x === '-' ? Array(n).fill('-') : [x, ...Array(n - 1).fill('-')])) as (string | null)[];
/** Broken-chord accompaniment. */
const arp = (chords: string, pat: number[], reps = 1) => chords.split('|').flatMap((c) => { const n = c.trim().split(/\s+/); return Array.from({ length: reps }, () => pat.map((i) => (i < 0 ? null : n[i % n.length]))).flat(); });
const P8 = [0, -1, 1, -1, 2, -1, 1, -1, 3, -1, 2, -1, 1, -1, 2, -1];
export const SCORES: Record<string, Score> = {
  title: { bpm: 72, wet: 0.5, parts: [{ inst: 'harp', gain: 0.13, notes: arp('D3 A3 D4 F#4|B2 F#3 B3 D4|G2 D3 G3 B3|A2 E3 A3 C#4|D3 A3 D4 F#4|F#2 C#3 F#3 A3|G2 D3 G3 B3|A2 E3 A3 D4', P8) }, { inst: 'flute', gain: 0.12, notes: w(4, 'A4 - D5 E5 F#5 - E5 D5 B4 - - D5 A4 - - . F#5 - A5 F#5 E5 - C#5 D5 B4 - D5 G5 F#5 E5 D5 -') }, { inst: 'pad', gain: 0.035, notes: w(16, 'D4+F#4 B3+F#4 B3+D4 A3+E4 D4+A4 C#4+F#4 B3+D4 A3+E4') }] },
  village: { bpm: 96, wet: 0.3, parts: [
    { inst: 'harp', gain: 0.11, notes: arp('G3 B3 D4 G4|E3 G3 B3 E4|C3 G3 C4 E4|D3 A3 D4 F#4|G3 B3 D4 G4|B2 F#3 B3 D4|C3 G3 C4 E4|D3 A3 C4 F#4', P8) },
    { inst: 'flute', gain: 0.105, notes: [...w(2, 'D5 - B4 D5 G5 - F#5 E5 E5 - D5 B4 G4 - - . C5 - E5 G5 E5 - D5 C5 D5 - F#5 A4 D5 - - .'), ...w(2, 'D5 - B4 D5 G5 - A5 B5 F#5 - D5 F#5 B4 - - . E5 G5 E5 C5 D5 - B4 A4 G4 - A4 B4 A4 - - .')] },
    { inst: 'bass', gain: 0.13, notes: w(8, 'G2 D3 E2 B2 C3 G2 D3 A2 G2 D3 B2 F#2 C3 E3 D3 D2') }, { inst: 'drum', gain: 0.10, swing: 0.12, notes: g('k . h . t . h . k . h h t . h .') }] },
  festival: { bpm: 126, wet: 0.22, parts: [
    { inst: 'string', gain: 0.085, swing: 0.16, notes: [...w(1, 'A4 - C5 D5 E5 - E5 D5 E5 - G5 - E5 - D5 - C5 - D5 E5 D5 - C5 A4 G4 - A4 - A4 - - . A4 - C5 D5 E5 - E5 D5 E5 - A5 - G5 - E5 - D5 - E5 D5 C5 - A4 G4 A4 - - - A4 - . .'), ...w(1, 'E5 - G5 A5 G5 - E5 - D5 - E5 G5 E5 - - . C5 - D5 E5 D5 - C5 - A4 - C5 D5 E5 - - . E5 - G5 A5 G5 - E5 - A5 - G5 E5 D5 - - . C5 - E5 D5 C5 - A4 G4 A4 - - - . . . .')] },
    { inst: 'harp', gain: 0.09, swing: 0.16, notes: arp('A3 E4 A4 C5|F3 C4 F4 A4|G3 D4 G4 B4|A3 E4 A4 E5', [0, -1, 2, 1, -1, 3, 1, -1, 0, -1, 2, 1, -1, 3, 2, -1]) }, { inst: 'bass', gain: 0.18, notes: arp('A2 A2 E2|F2 F2 C3|G2 G2 D3|A2 E3 A2', [0, -1, -1, 1, -1, -1, 2, -1, 0, -1, -1, 1, -1, 2, -1, -1]) },
    { inst: 'drum', gain: 0.24, swing: 0.16, notes: g('k . h t . h t . k . h t . t h t k . h t . h t . k k h t . t t t') }, { inst: 'drum', gain: 0.18, notes: g('. . . . s . . . . . . . s . . .') }] },
  field: { bpm: 112, wet: 0.32, parts: [
    { inst: 'brass', gain: 0.052, notes: [...w(2, 'D4 - - A4 - - D5 - C5 - B4 G4 A4 - - - B4 - - D5 - - G5 - F#5 - E5 C#5 D5 - - .'), ...w(2, 'F#5 - - E5 D5 - A4 - B4 - D5 B4 A4 - - - G4 - B4 D5 E5 - D5 B4 C#5 - A4 C#5 D5 - - .')] },
    { inst: 'string', gain: 0.042, notes: arp('D3 A3 D4|G3 D4 G4|G3 B3 D4|A3 E4 A4|D3 A3 F#4|B2 F#3 D4|G2 D3 B3|A2 E3 C#4', [0, 1, 2, 1, 0, 1, 2, 1, 0, 1, 2, 1, 2, 1, 2, 1]) }, { inst: 'bass', gain: 0.16, notes: w(8, 'D2 D2 G2 G2 G2 B2 A2 A2 D2 F#2 B2 B2 G2 E2 A2 A2') },
    { inst: 'harp', gain: 0.05, notes: w(16, 'F#5+A5 D5+B5 D5+G5 E5+A5 F#5+D6 D5+F#5 D5+G5 E5+C#5') }, { inst: 'drum', gain: 0.17, notes: g('k . . h t . k h k . . h t h t t') }] },
  hollow: { bpm: 58, wet: 0.7, parts: [{ inst: 'pad', gain: 0.045, notes: w(32, 'C3+G3 Ab2+Eb3 F2+C3 G2+D3') }, { inst: 'harp', gain: 0.085, notes: [...w(2, 'C5 . . . Eb5 . . . . . D5 . . . . . Ab4 . . . C5 . . . B4 . . . . . . .'), ...w(2, 'F4 . . Ab4 . . C5 . . . . . G5 . . . F5 . . D5 . . B4 . . . . . . . . .')] }, { inst: 'flute', gain: 0.045, notes: w(8, '. . . . G4 - F4 Eb4 . . . . D4 - - .') }, { inst: 'drum', gain: 0.16, notes: w(4, 'k . . . . . t .') }] },
  boss: { bpm: 138, wet: 0.25, parts: [{ inst: 'string', gain: 0.075, notes: arp('D3 D3 F3 A3|D3 D3 F3 Bb3|C3 C3 E3 G3|A2 A2 C#3 E3', [0, 1, 0, 2, 0, 3, 0, 2, 0, 1, 0, 2, 3, 2, 1, 2], 2) }, { inst: 'brass', gain: 0.085, notes: [...w(2, 'D4 - - . F4 - E4 - D4 - A3 - - - . .'), ...w(2, 'D4 - F4 - Bb4 - A4 - F4 - - - E4 - D4 -'), ...w(2, 'C4 - - . E4 - G4 - C5 - B4 G4 - - . .'), ...w(2, 'A4 - - - G4 - F4 E4 C#4 - - - E4 - - .')] }, { inst: 'bass', gain: 0.2, notes: w(4, 'D2 D2 . D2 D2 D2 F2 E2 D2 D2 . D2 Bb1 Bb1 C2 D2 C2 C2 . C2 C2 C2 E2 G2 A1 A1 . A1 A1 C#2 E2 A2') }, { inst: 'drum', gain: 0.34, notes: g('k . h . s . h k k . h k s . t t') }] },
  ...KARWAL_SCORES,
};
