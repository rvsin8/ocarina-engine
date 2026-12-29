import type { Vec3 } from '../core/math';

/**
 * How a conversation is filmed. The simulated camera keeps running underneath and never hears of this, so steering, replays and saves
 * are the same with or without it. One camera position for each line: whoever is speaking, past the shoulder of whoever is listening,
 * always from the same side of the two of them, closer as it goes on, and never with a wall or a head in the way.
 */
export interface Sitter { id: number; /** Between the eyes. */ eyes: Vec3; /** Which way they face. */ yaw: number }
export interface Take { eye: Vec3; at: Vec3; fov: number; roll: number }
export interface Room {
  speaker: Sitter; listener: Sitter | null; /** Everyone else who could stand in the way. */ others: Sitter[]; /** Buffalo, tractors, cots: things to film around. */ bulk: { x: number; y: number; z: number; r: number }[];
  /** The gameplay camera, which decides which side to film from. */ from: Vec3; /** Changes with every line. */ line: unknown; mood?: string;
  /** How far a straight line gets before it meets something solid; Infinity if it arrives. */ blocked: (a: Vec3, b: Vec3) => number; ground: (x: number, z: number) => number;
  aspect: number; /** For anyone who is unwell with it: no drift. */ calm: boolean;
}
const rad = Math.PI / 180, hyp = Math.hypot;
/** Angle off the line between them, distance from the speaker, lens. The first that sees the speaker clearly is used. */
const OVER: [number, number, number][] = [[17, 0, 30], [23, 0, 32]], ALONE: [number, number, number][] = [[27, 104, 33], [40, 104, 33], [16, 98, 33], [56, 108, 34], [27, 74, 40], [-24, 104, 33], [-42, 104, 34], [72, 108, 34], [-60, 90, 36], [88, 96, 38], [-88, 96, 38], [60, 66, 42], [104, 92, 40], /* and a wide of the two of them, when one stands over the other */ [48, 172, 42], [-48, 172, 42], [76, 172, 42], [-76, 172, 42]];

export class Coverage {
  private line: unknown = null; private side: { x: number; z: number } | null = null; private take: { eye: Vec3; fov: number; dist: number; look: Vec3; id: number; age: number; shift: number } | null = null; private last = -1; private run = 0; private seen: Vec3 | null = null;
  reset() { this.line = null; this.side = null; this.take = null; this.last = -1; this.run = 0; }
  frame(r: Room, dt: number): Take | null {
    const s = r.speaker.eyes, moved = this.seen && hyp(this.seen.x - s.x, this.seen.y - s.y, this.seen.z - s.z) > 26;
    if (r.line !== this.line || moved || (this.take && this.take.id !== r.speaker.id)) {
      if (r.line !== this.line) { this.run = r.speaker.id === this.last ? this.run + 1 : 0; this.last = r.speaker.id; }
      this.line = r.line; this.seen = { ...s }; this.take = this.choose(r);
    }
    const t = this.take; if (!t) return null; t.age += dt;
    // The look follows a head that nods or sits down, a moment behind it. The camera leans in by a hand's width over a long line.
    const k = 1 - Math.exp(-dt * 5); t.look.x += (s.x - t.look.x) * k; t.look.y += (s.y - t.look.y) * k; t.look.z += (s.z - t.look.z) * k;
    const push = r.calm ? 0 : Math.min(0.07, t.age * 0.011), e = { x: t.eye.x + (t.look.x - t.eye.x) * push, y: t.eye.y + (t.look.y - t.eye.y) * push, z: t.eye.z + (t.look.z - t.eye.z) * push }, d = hyp(t.look.x - e.x, t.look.y - e.y, t.look.z - e.z), tall = 2 * d * Math.tan((t.fov * rad) / 2);
    // Eyes a third of the way down, above the words, with room on the side they are looking toward.
    const ax = t.look.x - e.x, az = t.look.z - e.z, l = hyp(ax, az) || 1, side = t.shift * tall * Math.min(1, r.aspect) * 0.16;
    return { eye: e, at: { x: t.look.x + (-az / l) * side, y: t.look.y - tall * (r.aspect < 1 ? 0.21 : 0.17), z: t.look.z + (ax / l) * side }, fov: t.fov, roll: 0 };
  }
  private choose(r: Room): Coverage['take'] {
    const s = r.speaker.eyes, ahead = { x: s.x + Math.sin(r.speaker.yaw) * 90, y: s.y, z: s.z + Math.cos(r.speaker.yaw) * 90 }, l = r.listener?.eyes, away = l && (ahead.x - s.x) * (l.x - s.x) + (ahead.z - s.z) * (l.z - s.z) < 45 * hyp(l.x - s.x, l.z - s.z);
    // On the telephone, alone, or calling to someone else: film them from where they are looking.
    const o = l && !away ? l : ahead; let ax = o.x - s.x, az = o.z - s.z; const gap = hyp(ax, az) || 1; ax /= gap; az /= gap;
    // Stay on one side of the pair for the whole conversation: the side the player was already on.
    if (!this.side) { const nx = -az, nz = ax, w = (r.from.x - (s.x + o.x) / 2) * nx + (r.from.z - (s.z + o.z) / 2) * nz; this.side = w >= 0 ? { x: nx, z: nz } : { x: -nx, z: -nz }; }
    const n = this.side, hand = Math.sign(-az * n.x + ax * n.z) || 1, near = r.mood === 'sad' || r.mood === 'awe' || r.mood === 'shy' ? 0.86 : 1, wide = r.aspect < 1 ? 1.22 : 1;
    const over = r.listener && !away && gap > 34 && gap < 118 && this.run === 0 && Math.abs(r.listener.eyes.y - s.y) < 15 ? OVER.map(([a, , f]) => [a, gap + 74, f] as [number, number, number]) : [];
    // First a view with nobody else crowding the face and nobody cut off at the neck; then one that is only clear of the second; then any clear one.
    for (const [strict, whole] of [[true, true], [false, true], [true, false], [false, false]]) for (const [deg, far, fov] of [...over, ...ALONE]) {
      const a = deg * rad * hand, c = Math.cos(a), q = Math.sin(a), dx = ax * c - az * q, dz = ax * q + az * c, back = over.length && far === gap + 74, d = far * wide * (back ? 1 : near * (this.run > 1 ? 0.88 : 1)), eye = { x: s.x + dx * d, y: s.y + (back ? 7 : 1.5) + (r.listener ? Math.max(-8, Math.min(10, (r.listener.eyes.y - s.y) * 0.35)) : 0), z: s.z + dz * d };
      eye.y = Math.max(eye.y, r.ground(eye.x, eye.z) + 16); if (this.clear(r, eye, back ? 12 : 15, strict!) && (!whole || !this.beheads(r, eye, d, fov, hand))) return { eye, fov, dist: d, look: { ...s }, id: r.speaker.id, age: 0, shift: hand };
    }
    return null;
  }
  /** Would somebody standing close by be in the picture from the shoulders down, with the head above its top edge? */
  private beheads(r: Room, eye: Vec3, dist: number, fov: number, shift: number) {
    const s = r.speaker.eyes, tall = 2 * dist * Math.tan((fov * rad) / 2), fx = s.x - eye.x, fz = s.z - eye.z, l = hyp(fx, fz) || 1, side = shift * tall * Math.min(1, r.aspect) * 0.16, ax = s.x - (fz / l) * side - eye.x, az = s.z + (fx / l) * side - eye.z, m = hyp(ax, az) || 1, half = Math.tan((fov * rad) / 2), rise = (s.y - tall * (r.aspect < 1 ? 0.21 : 0.17) - eye.y) / m;
    for (const o of [...(r.listener ? [r.listener] : []), ...r.others]) {
      const x = o.eyes.x - eye.x, z = o.eyes.z - eye.z, deep = (x * ax + z * az) / m, across = Math.abs((x * -az + z * ax) / m); if (deep < 8 || deep > dist * 1.6) continue;
      if (across - 13 < deep * half * r.aspect && o.eyes.y + 3 > eye.y + deep * (rise + half)) return true;
    } return false;
  }
  /** Nothing solid between lens and face, nor just beside the lens, and nobody's head across it. */
  private clear(r: Room, eye: Vec3, berth: number, strict: boolean) {
    const s = r.speaker.eyes, L = hyp(eye.x - s.x, eye.y - s.y, eye.z - s.z), past = { x: eye.x + ((eye.x - s.x) / L) * 12, y: eye.y, z: eye.z + ((eye.z - s.z) / L) * 12 }; if (r.blocked(s, past) < L + 10) return false;
    const px = -(eye.z - s.z) / L, pz = (eye.x - s.x) / L; for (const w of [-9, 9]) if (r.blocked({ x: s.x + px * w * 0.6, y: s.y - 8, z: s.z + pz * w * 0.6 }, { x: eye.x + px * w, y: eye.y - 4, z: eye.z + pz * w }) < L - 6) return false;
    for (const b of r.bulk) { const t = Math.max(0, Math.min(1.1, ((b.x - s.x) * (eye.x - s.x) + (b.z - s.z) * (eye.z - s.z)) / (L * L))); if (t > 0.1 && hyp(s.x + (eye.x - s.x) * t - b.x, s.z + (eye.z - s.z) * t - b.z) < b.r && s.y + (eye.y - s.y) * t < b.y) return false; }
    for (const o of [...(r.listener ? [r.listener] : []), ...r.others]) { const t = ((o.eyes.x - s.x) * (eye.x - s.x) + (o.eyes.z - s.z) * (eye.z - s.z)) / (L * L); if (t < 0.06 || t > 1.12) continue; const x = s.x + (eye.x - s.x) * t, y = s.y + (eye.y - s.y) * t, z = s.z + (eye.z - s.z) * t, off = hyp(o.eyes.x - x, o.eyes.z - z), wideAt = berth + 5 * (1 - t); if (off < wideAt && Math.abs(o.eyes.y - y) < 34) return false; if (strict && o !== r.listener && off < 34) return false; if (berth > 12 && t > 0.35 && off < 30 && o.eyes.y - y > 15) return false; /* a standing coat fills the frame */ }
    return true;
  }
}
