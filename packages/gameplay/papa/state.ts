/** What the campaign remembers. Kept free of imports so the save file can own it. */
export interface Papa {
  v: 1;
  /** Chapter 1 to 8; 9 once the story has been told. */ ch: number; /** Beat inside the chapter. */ beat: number;
  /** Choices and discoveries. */ bits: string[]; /** Counts: money, calls, hours. */ n: Record<string, number>;
  /** Memories, sounds and pictures kept, in order. */ album: string[];
  /** Where to come back to after one of Papa's tales. */ back?: [string, string];
}
export const freshPapa = (): Papa => ({ v: 1, ch: 1, beat: 0, bits: [], n: {}, album: [] });
/** Accept anything a disk, an older build or a hand edit might hold, and return something playable. */
export function repairPapa(x: unknown): Papa | undefined {
  if (!x || typeof x !== 'object') return undefined; const q = x as Partial<Papa>, int = (v: unknown, lo: number, hi: number) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.floor(v))) : lo), words = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((s): s is string => typeof s === 'string'))] : []);
  const n: Record<string, number> = {}; if (q.n && typeof q.n === 'object') for (const [k, v] of Object.entries(q.n)) if (typeof v === 'number' && Number.isFinite(v)) n[k] = v;
  const back = Array.isArray(q.back) && q.back.length === 2 && q.back[0] === 'k-lohri' && ['fire', 'after'].includes(q.back[1]) ? (q.back as [string, string]) : undefined;
  return { v: 1, ch: int(q.ch, 1, 9), beat: int(q.beat, 0, 99), bits: words(q.bits), n, album: words(q.album), ...(back ? { back } : {}) };
}
