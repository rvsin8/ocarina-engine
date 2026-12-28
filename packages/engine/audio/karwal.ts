import type { Vec3 } from '../core/math';
/**
 * The sounds of Karwal, the mela and the night shift. All synthesised when they are heard; no recording is used, so the
 * tubewell, the flour mill and the wind you "keep" on the tape are this file's idea of them.
 */
type Osc = OscillatorType;
export interface Tone { f: number; to?: number; d: number; type?: Osc; g?: number; at?: number; a?: number; vib?: number }
export interface Hiss { d: number; f: number; to?: number; q?: number; type?: BiquadFilterType; g?: number; at?: number; a?: number }
export interface Kit { T(t: Tone, k?: number): void; H(h: Hiss, k?: number): void; V(f: number, to: number, d: number, g: number, form: [number, number]): void; rnd(): number; pitch: number }

/** A dhol has two skins: the bent stick on the bass side (dagga) and the thin cane on the treble (tilli). */
const bass = ({ T, H }: Kit, at = 0, g = 0.75) => { T({ f: 118, to: 58, d: 0.34, g, at }, 1); T({ f: 61, d: 0.3, g: g * 0.5, at }, 1); H({ d: 0.02, f: 420, g: g * 0.4, at }); };
const cane = ({ T, H }: Kit, at = 0, g = 0.4) => { T({ f: 460, to: 390, d: 0.07, type: 'triangle', g: g * 0.6, at }, 1); H({ d: 0.05, f: 3300, q: 1.6, g, at }); };
export const KARWAL_SOUNDS: Record<string, (k: Kit, b?: string) => void> = {
  sparrow: ({ T, rnd }) => { let t = 0; for (let i = 0, n = 3 + Math.floor(rnd() * 3); i < n; i++) { const f = 3300 + rnd() * 900; T({ f, to: f * 1.28, d: 0.045, g: 0.1, at: t }, 1); T({ f: f * 1.25, to: f * 0.86, d: 0.06, g: 0.085, at: t + 0.045 }, 1); t += 0.13 + rnd() * 0.12; } },
  page: ({ H }) => { H({ d: 0.2, f: 2400, to: 5200, q: 0.8, g: 0.13, a: 0.07 }); H({ d: 0.09, f: 1300, q: 0.7, g: 0.12, at: 0.19 }); },
  kids: ({ V, rnd }) => { for (let i = 0; i < 4; i++) { const f = 330 + rnd() * 170; V(f, f * (1.15 + rnd() * 0.4), 0.18 + rnd() * 0.18, 0.2, [900, 2100]); } },
  fire: ({ H, rnd }) => { for (let i = 0; i < 3; i++) H({ d: 0.02 + rnd() * 0.03, f: 1400 + rnd() * 2600, q: 1.2, g: 0.12 + rnd() * 0.22, at: rnd() * 0.3 }); },
  dhol: (k, b) => { if (b === 'roll') { for (let i = 0; i < 5; i++) cane(k, i * 0.055, 0.16 + i * 0.05); bass(k, 0.29, 0.8); cane(k, 0.29, 0.4); } else { bass(k); cane(k); } },
  pump: ({ T, H }) => { T({ f: 640, to: 470, d: 0.2, type: 'sawtooth', g: 0.035, vib: 21 }); H({ d: 0.26, f: 700, to: 1700, q: 1.2, g: 0.2, a: 0.1, at: 0.1 }); T({ f: 180, to: 120, d: 0.07, type: 'triangle', g: 0.25, at: 0.31 }); },
  dig: ({ T, H }) => { H({ d: 0.16, f: 620, to: 260, q: 0.6, g: 0.4 }); T({ f: 120, to: 60, d: 0.12, g: 0.4 }); H({ d: 0.22, f: 1700, to: 800, q: 0.6, g: 0.08, at: 0.12 }); },
  gush: ({ H, T, rnd }) => { H({ d: 1.5, f: 520, to: 900, q: 0.5, g: 0.34, a: 0.16 }); H({ d: 1.3, f: 1900, to: 1300, q: 0.7, g: 0.12, a: 0.2 }); for (let i = 0; i < 7; i++) { const f = 300 + rnd() * 420; T({ f, to: f * 1.7, d: 0.07, g: 0.06, at: rnd() * 1.2 }, 1); } },
  bell: ({ T }) => { for (const [f, g, d] of [[1244, 0.17, 0.9], [2490, 0.09, 0.5], [3390, 0.05, 0.3]]) { T({ f, d, g }); T({ f: f * 1.003, d: d * 0.8, g: g * 0.7, at: 0.12 }); } },
  wheel: ({ T, H }) => { T({ f: 1900, d: 0.012, type: 'square', g: 0.04 }); H({ d: 0.05, f: 900, q: 0.8, g: 0.05 }); },
  engine: ({ T }) => { T({ f: 62, d: 0.24, type: 'sawtooth', g: 0.12, a: 0.05 }); T({ f: 93, d: 0.24, type: 'triangle', g: 0.14, a: 0.05 }); },
  tuk: ({ T, H }) => { for (let i = 0; i < 6; i++) { T({ f: 150, to: 74, d: 0.075, type: 'square', g: 0.13, at: i * 0.27 }, 1); H({ d: 0.05, f: 520, q: 1.4, g: 0.2, at: i * 0.27 }); H({ d: 0.09, f: 2100, q: 0.7, g: 0.04, at: i * 0.27 + 0.1 }); } },
  wind: ({ H }) => { H({ d: 2.4, f: 1100, to: 2300, q: 0.7, g: 0.16, a: 0.9 }); H({ d: 2.0, f: 3400, to: 5200, q: 0.8, g: 0.06, a: 0.8, at: 0.3 }); },
  tape: ({ T, H }) => { T({ f: 260, to: 170, d: 0.05, type: 'square', g: 0.13 }); H({ d: 0.03, f: 2400, g: 0.3 }); H({ d: 0.4, f: 5200, q: 0.5, g: 0.03, at: 0.06, a: 0.05 }); },
  shutter: ({ H, T }) => { H({ d: 0.025, f: 3800, q: 1.2, g: 0.4 }); T({ f: 900, to: 420, d: 0.03, type: 'triangle', g: 0.14 }); H({ d: 0.035, f: 2300, q: 1.2, g: 0.32, at: 0.085 }); },
  bat: ({ T, H }) => { T({ f: 520, to: 210, d: 0.1, type: 'triangle', g: 0.6 }); H({ d: 0.03, f: 1900, g: 0.45 }); T({ f: 1050, d: 0.05, g: 0.12 }); },
  ball: ({ T, H }) => { T({ f: 230, to: 120, d: 0.07, g: 0.35 }); H({ d: 0.05, f: 800, g: 0.14 }); },
  scratch: ({ H }) => { for (let i = 0; i < 3; i++) H({ d: 0.09, f: 3100 + i * 500, q: 2.4, g: 0.1, at: i * 0.11, a: 0.02 }); },
  simmer: ({ H, T, rnd }) => { H({ d: 0.7, f: 3600, q: 0.6, g: 0.05, a: 0.15 }); for (let i = 0; i < 4; i++) { const f = 190 + rnd() * 180; T({ f, to: f * 1.6, d: 0.06, g: 0.09, at: rnd() * 0.6 }, 1); } },
  chop: ({ T, H }) => { T({ f: 240, to: 130, d: 0.05, type: 'triangle', g: 0.4 }); H({ d: 0.05, f: 2600, to: 1400, g: 0.2 }); },
  horn: ({ T }) => { for (const f of [392, 494]) T({ f, d: 0.36, type: 'sawtooth', g: 0.08, a: 0.02 }, 1); },
  ring: ({ T }) => { for (const at of [0, 0.42]) for (const f of [440, 480]) T({ f, d: 0.34, g: 0.1, a: 0.02, at, vib: 20 }, 1); },
  whistle: ({ T }) => { T({ f: 1480, to: 1980, d: 0.2, g: 0.13, a: 0.04 }, 1); T({ f: 1980, to: 1320, d: 0.34, g: 0.13, a: 0.03, at: 0.24 }, 1); },
  sit: ({ T, H }) => { T({ f: 270, to: 190, d: 0.22, type: 'sawtooth', g: 0.03, vib: 15 }); H({ d: 0.16, f: 900, q: 0.6, g: 0.1, a: 0.04 }); },
};

/** What each place sounds like when nobody is doing anything: [bed Hz, level, swell Hz] and the calls laid over it. */
export const KARWAL_AIR: Record<string, { bed: [number, number, number]; every: [number, number]; call(k: Kit): void }> = {
  village: { bed: [480, 0.022, 0.09], every: [2.2, 5], call: (k) => { const r = k.rnd(); if (r < 0.5) KARWAL_SOUNDS.sparrow(k); else if (r < 0.72) for (const [f, d, at] of [[470, 0.16, 0], [540, 0.4, 0.22], [450, 0.2, 0.7]]) k.T({ f, to: f * 0.96, d, g: 0.045, at, a: 0.04, vib: 6 }, 1); else if (r < 0.86) k.V(420, 300, 0.12, 0.022, [800, 1300]); else k.T({ f: 2100, d: 0.5, g: 0.008, vib: 3 }, 1); } },
  field: { bed: [720, 0.045, 0.13], every: [2.4, 6], call: (k) => { if (k.rnd() < 0.55) for (let i = 0, n = 6 + Math.floor(k.rnd() * 7); i < n; i++) { const f = 2700 + k.rnd() * 1500; k.T({ f, to: f * (0.85 + k.rnd() * 0.35), d: 0.05, g: 0.022, at: i * 0.085 }, 1); } else for (const at of [0, 0.17, 0.3, 0.43]) k.T({ f: 1650, to: 2250, d: 0.09, g: 0.025, at, type: 'triangle' }, 1); } },
  // January: no crickets. A dog three lanes over, and a pair of owlets.
  night: { bed: [300, 0.02, 0.07], every: [4, 9], call: (k) => { if (k.rnd() < 0.5) for (const at of k.rnd() < 0.5 ? [0, 0.34] : [0, 0.3, 0.95]) { k.T({ f: 430, to: 270, d: 0.1, type: 'sawtooth', g: 0.018, at }); k.H({ d: 0.08, f: 900, q: 2, g: 0.03, at }); } else for (let i = 0; i < 5; i++) k.T({ f: 1500 + i * 60, to: 2100, d: 0.06, type: 'triangle', g: 0.018, at: i * 0.09 }, 1); } },
  street: { bed: [170, 0.10, 0.05], every: [2, 6], call: (k) => { const r = k.rnd(); if (r < 0.5) k.H({ d: 2.6, f: 260, to: 700, q: 0.6, g: 0.07, a: 1.2 }); else if (r < 0.7) for (const f of [330, 415]) k.T({ f, d: 0.22, type: 'sawtooth', g: 0.014 }, 1); else k.H({ d: 0.5, f: 1900, to: 900, q: 0.6, g: 0.02, a: 0.2 }); } },
};

/** Loops with a place in the world. The nearest point of each is what you hear, so a canal is loud along its whole bank. */
export interface Bed { kind: 'water' | 'fire' | 'motor' | 'crowd'; pts: Vec3[]; reach?: number; gain?: number }
export const nearest = (pts: Vec3[], p: Vec3) => {
  let best = Infinity, out = pts[0]; if (pts.length === 1) return { at: out, d: Math.hypot(out.x - p.x, out.y - p.y, out.z - p.z) };
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], ux = b.x - a.x, uz = b.z - a.z, L = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * ux + (p.z - a.z) * uz) / L)), x = a.x + ux * t, z = a.z + uz * t, y = a.y + (b.y - a.y) * t, d = Math.hypot(x - p.x, y - p.y, z - p.z); if (d < best) { best = d; out = { x, y, z }; } }
  return { at: out, d: best };
};
export class Beds {
  private live: { b: Bed; g: GainNode; lp: BiquadFilterNode; pan: StereoPannerNode; stop: () => void }[] = []; private seen: Bed[] | null = null;
  constructor(private c: AudioContext, private out: AudioNode, private noise: AudioBuffer) {}
  set(beds: Bed[]) { if (beds === this.seen) return; this.seen = beds; this.clear(); for (const b of beds) this.live.push(this.make(b)); }
  clear() { for (const x of this.live) { x.g.gain.setTargetAtTime(0, this.c.currentTime, 0.2); window.setTimeout(x.stop, 900); } this.live = []; }
  private make(b: Bed) {
    const c = this.c, g = c.createGain(), lp = c.createBiquadFilter(), pan = c.createStereoPanner(), on: AudioScheduledSourceNode[] = []; g.gain.value = 0; lp.type = 'lowpass'; lp.frequency.value = 9000; lp.connect(pan).connect(g).connect(this.out);
    const air = (f: number, q: number, level: number, rate = 0, depth = 0) => { const s = c.createBufferSource(), bp = c.createBiquadFilter(), k = c.createGain(); s.buffer = this.noise; s.loop = true; s.loopEnd = this.noise.duration; bp.type = 'bandpass'; bp.frequency.value = f; bp.Q.value = q; k.gain.value = level; s.connect(bp).connect(k).connect(lp); s.start(0, Math.random() * 1.5); on.push(s); if (rate) { const l = c.createOscillator(), lg = c.createGain(); l.frequency.value = rate; lg.gain.value = depth; l.connect(lg).connect(k.gain); l.start(); on.push(l); } };
    if (b.kind === 'water') { air(430, 0.7, 0.30, 0.31, 0.06); air(1350, 1.2, 0.10, 0.83, 0.05); air(2900, 1.6, 0.035, 2.1, 0.02); }
    else if (b.kind === 'fire') { air(240, 0.5, 0.42, 0.7, 0.12); air(1700, 0.6, 0.07, 5.3, 0.05); }
    else if (b.kind === 'crowd') { air(520, 1.1, 0.24, 0.23, 0.08); air(1150, 1.5, 0.10, 0.61, 0.05); }
    else { air(140, 0.9, 0.7, 6.5, 0.6); air(700, 1.2, 0.09, 6.5, 0.08); const o = c.createOscillator(), k = c.createGain(); o.type = 'sawtooth'; o.frequency.value = 52; k.gain.value = 0.12; o.connect(k).connect(lp); o.start(); on.push(o); }
    return { b, g, lp, pan, stop: () => { for (const s of on) s.stop(); g.disconnect(); } };
  }
  /** Distance takes the top off a sound before it takes the sound: a far tubewell is only its thump. */
  hear(ear: Vec3, yaw: number) { const t = this.c.currentTime; for (const x of this.live) { const { at, d } = nearest(x.b.pts, ear), R = x.b.reach ?? 900, k = Math.max(0, 1 - d / R), dx = at.x - ear.x, dz = at.z - ear.z; x.g.gain.setTargetAtTime((x.b.gain ?? 1) * k * k, t, 0.12); x.lp.frequency.setTargetAtTime(700 + 8200 * k * k, t, 0.15); x.pan.pan.setTargetAtTime(Math.max(-0.8, Math.min(0.8, -(dx * Math.cos(yaw) - dz * Math.sin(yaw)) / Math.max(200, d))), t, 0.1); } }
}
